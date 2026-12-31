import {MemoryTable} from '@/db/memory/table';
import {postChanges, postReplaced} from '@/db/persist/broadcast';
import {
	clearStoredAccount,
	CubedeskDb,
	DATA_VERSION,
	disablePersistence,
	getActiveUserId,
	getDatabase,
	pendingSolvesFor,
} from '@/db/persist/database';
import {getLiveTabIds, SOLVE_SYNC_LOCK, withLock} from '@/db/persist/locks';
import {beginSolveSync} from '@/db/persist/sync-status';
import {
	applyChanges,
	clearLocalDataStaleMark,
	enqueueWrite,
	flushWrites,
	isLocalDataMarkedStale,
} from '@/db/persist/writes';
import {applySessionChanges, getSessionDb, initSessionDb} from '@/db/sessions/init';
import {applySolveChanges, getSolveDb, initSolveDb} from '@/db/solves/init';
import {getLinkedDrillSolveIds} from '@/db/solves/query';
import {clearAllSolveStatCache} from '@/db/solves/stats/solves/caching';
import {generateUUID} from '@/shared/code';
import {Session} from '@/types/session';
import {Solve} from '@/types/solve';
import {UserAccount} from '@/types/user';
import {checkConnection, isOnline} from '@/util/online';
import {toastError} from '@/util/toast';
import {trpc} from '@/util/trpc';
import {onlineManager} from '@tanstack/react-query';
import {TRPCClientError} from '@trpc/client';

export async function syncRequest<T>(request: (options: {signal: AbortSignal}) => Promise<T>) {
	if (!isOnline()) throw new Error('Offline');
	const controller = new AbortController();
	const unsubscribe = onlineManager.subscribe((online) => {
		if (!online) controller.abort();
	});
	const timer = setTimeout(checkConnection, 500);
	try {
		return await request({signal: controller.signal});
	} catch (error) {
		if (isOnline() && error instanceof TRPCClientError && !error.data) {
			await checkConnection();
		}
		throw error;
	} finally {
		clearTimeout(timer);
		unsubscribe();
	}
}

type SyncUser = Pick<UserAccount, 'id' | 'offline_hash'>;

export function asLocalSolves(solves: Awaited<ReturnType<typeof trpc.solve.list.query>>) {
	// The list is a lean subset of solve fields, which the local store has always held as Solve
	return solves as unknown as Solve[];
}

interface LocalSnapshot {
	solves: Solve[];
	sessions: Session[];
	current: boolean;
}

/**
 * Reads the local copy of the user's solves and sessions. Returns null when there is none for this user (or it can't
 * be read in time), in which case data must be fetched from the server.
 *
 * The local copy is current when it was synced at the server's current offline hash, nothing marked it stale since,
 * and no change is still waiting on its hash update. Otherwise it can still be shown while a fresh copy downloads.
 */
export async function loadLocalSnapshot(
	user: SyncUser,
	timeoutMs: number,
): Promise<LocalSnapshot | null> {
	const db = getDatabase();
	if (!db) {
		return null;
	}

	const read = readSnapshot(db, user).catch((error) => {
		console.error('Could not read local data', error);
		if (error?.name === 'OpenFailedError' || error?.name === 'MissingAPIError') {
			// e.g. private browsing modes that block IndexedDB
			disablePersistence('open failed');
		}
		return null;
	});

	// A late result is ignored: by then the caller has fetched from the server instead
	return Promise.race([read, delay(timeoutMs).then(() => null)]);
}

async function readSnapshot(db: CubedeskDb, user: SyncUser): Promise<LocalSnapshot | null> {
	const markedStale = isLocalDataMarkedStale();

	return db.transaction(
		'r',
		[db.meta, db.pendingOps, db.solves, db.sessions, db.pendingSolves],
		async () => {
			const meta = await db.meta.get('sync');
			if (!meta || meta.userId !== user.id || meta.dataVersion !== DATA_VERSION) {
				const queued = await pendingSolvesFor(db, user.id).toArray();
				if (!queued.length) return null;
				return {
					solves: queued.flatMap(({solve}) => (solve ? [solve] : [])),
					sessions: [],
					current: false,
				};
			}

			const current =
				!markedStale &&
				meta.valid &&
				meta.hash === (user.offline_hash ?? null) &&
				!(await db.pendingOps.count());

			const [solves, sessions] = await Promise.all([
				db.solves.toArray(),
				db.sessions.toArray(),
			]);
			return {solves, sessions, current};
		},
	);
}

/**
 * Brings the solves and sessions in memory and in the local copy up to date with the server. Changes made in memory
 * while this runs are kept on top of the server's data.
 *
 * When memory holds a local copy with a known sync revision, only what changed on the server since then is fetched.
 * Otherwise, or when the result doesn't add up, everything is downloaded and the local copy is replaced.
 *
 * The new local copy is marked as synced at `user.offline_hash`, which must have been read before this fetch. Pass
 * `forceNewHash` when that hash may be outdated (e.g. after a server-side bulk change), so a new one is set first.
 * Pass `hasLocalData: false` when memory holds no solves yet, so the UI can show they're still loading.
 */
export async function refetchSolvesAndSessions(
	user: SyncUser,
	options: {forceNewHash?: boolean; hasLocalData?: boolean} = {},
) {
	if (!isOnline()) return;
	const finishSync = beginSolveSync(options.hasLocalData ?? true);
	const solveChanges = trackChanges(getSolveDb());
	const sessionChanges = trackChanges(getSessionDb());

	try {
		await withLock(SOLVE_SYNC_LOCK, async () => {
			if (getActiveUserId() !== user.id) return;
			const db = getDatabase();
			if (db) {
				const queued = await pendingSolvesFor(db, user.id)
					.toArray()
					.catch((error) => {
						console.error('Could not read unsynced solves', error);
						disablePersistence('pending solves unreadable');
						return [];
					});
				if (getActiveUserId() !== user.id) return;
				const changed = solveChanges.ids();
				for (const {id, solve} of queued) {
					if (changed.has(id)) continue;
					if (solve) getSolveDb().put(solve);
					else getSolveDb().remove(id);
					solveChanges.keep(id);
				}
			}
			await downloadSolvesAndSessions(user, options, solveChanges, sessionChanges);
		});
	} finally {
		solveChanges.stop();
		sessionChanges.stop();
		finishSync();
	}
}

async function downloadSolvesAndSessions(
	user: SyncUser,
	options: {forceNewHash?: boolean; hasLocalData?: boolean},
	solveChanges: ChangeTracker<Solve>,
	sessionChanges: ChangeTracker<Session>,
) {
	let hash = user.offline_hash ?? null;
	let persist = !!getDatabase();
	let orphanOpIds: string[] = [];

	if (persist) {
		try {
			const pending = await findPendingOps();
			orphanOpIds = pending.orphanIds;

			// A change may have reached the server without its hash update (e.g. its tab closed in between), so other
			// devices may not know about it. Set a new hash before fetching to make them resync too.
			if (pending.any || options.forceNewHash) {
				const nextHash = generateUUID();
				await syncRequest((opts) =>
					trpc.user.updateOfflineHash.mutate({hash: nextHash}, opts),
				);
				hash = nextHash;
			}
		} catch (error) {
			if (!isOnline()) return;
			console.error('Could not prepare local data resync', error);
			persist = false;
		}
	}

	if (persist && options.hasLocalData !== false) {
		const since = await readLocalRev(user.id);
		if (since !== null) {
			try {
				const upToDate = await syncChanges(
					user.id,
					hash,
					since,
					orphanOpIds,
					solveChanges,
					sessionChanges,
				);
				if (upToDate) {
					return;
				}
			} catch (error) {
				handleFetchFailure(error, options.hasLocalData);
				return;
			}
		}
	}

	let rev: number;
	let solves: Solve[];
	let sessions: Session[];
	try {
		// Read first, so changes made during the download are fetched again by the next sync rather than missed
		rev = await syncRequest((opts) => trpc.sync.rev.query(undefined, opts));
		const [listedSolves, listedSessions] = await Promise.all([
			syncRequest((opts) => trpc.solve.list.query(undefined, opts)),
			syncRequest((opts) => trpc.session.list.query(undefined, opts)),
		]);
		solves = asLocalSolves(listedSolves);
		sessions = listedSessions;
	} catch (error) {
		handleFetchFailure(error, options.hasLocalData);
		return;
	}

	if (getActiveUserId() !== user.id) return;
	initSolveDb(solveChanges.applyTo(solves));
	initSessionDb(sessionChanges.applyTo(sessions));

	if (persist) {
		await writeSnapshot(user.id, hash, rev, orphanOpIds);
	} else {
		enqueueWrite('invalidate', (db) =>
			db.meta.update('sync', {valid: false}).then(() => undefined),
		);
	}
}

function handleFetchFailure(error: unknown, hasLocalData: boolean | undefined) {
	enqueueWrite('invalidate', (db) =>
		db.meta.update('sync', {valid: false}).then(() => undefined),
	);
	if (!isOnline()) return;
	console.error('Could not fetch solves and sessions', error);
	toastError(
		hasLocalData === false
			? 'Could not load your solves. Please check your connection and refresh.'
			: 'Could not sync your solves. Showing the copy saved on this device.',
	);
}

/**
 * Returns the sync revision of the local copy, or null when it has none or can't be brought up to date by applying
 * changes: a failed local write may have left it differing from the server in ways no later change would correct.
 */
async function readLocalRev(userId: string): Promise<number | null> {
	if (isLocalDataMarkedStale()) {
		return null;
	}

	try {
		const meta = await getDatabase()?.meta.get('sync');
		if (!meta || meta.userId !== userId || meta.dataVersion !== DATA_VERSION) {
			return null;
		}

		return typeof meta.rev === 'number' ? meta.rev : null;
	} catch (error) {
		console.error('Could not read the local sync revision', error);
		return null;
	}
}

// Above this many changed records, other tabs reload the whole local copy instead of reading them one by one
const REPLACE_NOTICE_THRESHOLD = 2000;

/**
 * Fetches what changed on the server since revision `since`, and applies it to memory and the local copy. Returns
 * false when the local copy can't be trusted afterwards, in which case everything must be downloaded.
 */
async function syncChanges(
	userId: string,
	hash: string | null,
	since: number,
	orphanOpIds: string[],
	solveChanges: ChangeTracker<Solve>,
	sessionChanges: ChangeTracker<Session>,
): Promise<boolean> {
	const changes = await syncRequest((opts) => trpc.sync.changes.query({since}, opts));
	if (getActiveUserId() !== userId) return true;
	if (changes.rev < since) {
		return false;
	}

	const solveDb = getSolveDb();
	const sessionDb = getSessionDb();
	const locallyChangedSolves = solveChanges.ids();
	const locallyChangedSessions = sessionChanges.ids();

	const putSessions = changes.sessions.filter(
		(session) => !locallyChangedSessions.has(session.id),
	);
	const putSessionIds = new Set(putSessions.map((session) => session.id));
	const deleteSessionIds = changes.deletedSessionIds.filter(
		(id) => !locallyChangedSessions.has(id) && !putSessionIds.has(id),
	);

	const putSolves = asLocalSolves(changes.solves).filter(
		(solve) => !locallyChangedSolves.has(solve.id),
	);
	const deleteSolveIds = new Set(changes.deletedSolveIds);
	for (const sessionId of deleteSessionIds) {
		// Deleting a session deletes its solves, which the server doesn't list one by one
		solveDb.find({session_id: sessionId}).forEach((solve) => deleteSolveIds.add(solve.id));
	}
	locallyChangedSolves.forEach((id) => deleteSolveIds.delete(id));
	// A solve the server still has was created again after it was deleted
	putSolves.forEach((solve) => deleteSolveIds.delete(solve.id));
	for (const id of getLinkedDrillSolveIds(deleteSolveIds)) deleteSolveIds.add(id);

	// A server change that was skipped in favor of a local one is fetched again next time, in case the local change
	// doesn't make it to the server
	const skipped =
		changes.solves.some((solve) => locallyChangedSolves.has(solve.id)) ||
		changes.deletedSolveIds.some((id) => locallyChangedSolves.has(id)) ||
		changes.sessions.some((session) => locallyChangedSessions.has(session.id)) ||
		changes.deletedSessionIds.some((id) => locallyChangedSessions.has(id));

	solveChanges.mute(() => applySolveChanges(putSolves, Array.from(deleteSolveIds)));
	sessionChanges.mute(() => applySessionChanges(putSessions, deleteSessionIds));

	const local = {
		putSolves: putSolves.map((solve) => solveDb.get(solve.id)).filter((solve) => !!solve),
		deleteSolveIds: Array.from(deleteSolveIds),
		putSessions: putSessions.map((session) => sessionDb.get(session.id)).filter((s) => !!s),
		deleteSessionIds,
	};
	const solveIds = [...local.putSolves.map((solve) => solve.id), ...local.deleteSolveIds];
	const sessionIds = [...local.putSessions.map((session) => session.id), ...deleteSessionIds];

	let matchesServer = true;
	await enqueueWrite(
		'sync-changes',
		async (db) => {
			await db.pendingOps.bulkDelete(orphanOpIds);
			await applyChanges(db, local);

			// Changes still in flight may or may not have reached the server, so the counts can't be compared
			const changesInFlight =
				(await db.pendingOps.count()) || (await pendingSolvesFor(db, userId).count());
			if (!changesInFlight) {
				const [solveCount, sessionCount] = await Promise.all([
					db.solves.count(),
					db.sessions.count(),
				]);
				matchesServer =
					solveCount === changes.solveCount && sessionCount === changes.sessionCount;
			}

			await db.meta.put({
				key: 'sync',
				userId,
				hash,
				rev: skipped ? since : changes.rev,
				valid: !changesInFlight && matchesServer,
				dataVersion: DATA_VERSION,
				updatedAt: Date.now(),
			});
		},
		() => {
			if (solveIds.length + sessionIds.length > REPLACE_NOTICE_THRESHOLD) {
				postReplaced();
			} else {
				postChanges(solveIds, sessionIds);
			}
		},
	);

	if (!matchesServer) {
		console.warn(
			'Local data does not match the server after syncing changes. Downloading it all.',
		);
	}
	return matchesServer;
}

interface ChangeTracker<T extends {id: string}> {
	applyTo: (records: T[]) => T[];
	// The ids of records changed in memory so far
	ids: () => Set<string>;
	keep: (id: string) => void;
	// Runs changes that come from the server, which are not tracked
	mute: (change: () => void) => void;
	stop: () => void;
}

function trackChanges<T extends {id: string}>(table: MemoryTable<T>): ChangeTracker<T> {
	const changedIds = new Set<string>();
	let muted = false;
	const stop = table.watch((id) => {
		if (!muted) {
			changedIds.add(id);
		}
	});

	return {
		stop,
		ids: () => new Set(changedIds),
		keep: (id) => changedIds.add(id),
		mute: (change) => {
			muted = true;
			try {
				change();
			} finally {
				muted = false;
			}
		},
		applyTo: (records) => {
			if (!changedIds.size) {
				return records;
			}

			const merged = records.filter((record) => !changedIds.has(record.id));
			changedIds.forEach((id) => {
				const record = table.get(id);
				if (record) {
					merged.push(record);
				}
			});
			return merged;
		},
	};
}

// Without Web Locks, an op this old is assumed to belong to a closed tab
const ORPHAN_OP_AGE_MS = 5 * 60 * 1000;

/**
 * Finds pending ops, and which of them were left behind by tabs that are no longer open
 */
async function findPendingOps(): Promise<{any: boolean; orphanIds: string[]}> {
	const db = getDatabase();
	if (!db) {
		return {any: false, orphanIds: []};
	}

	const ops = await db.pendingOps.toArray();
	if (!ops.length) {
		return {any: false, orphanIds: []};
	}

	const liveTabs = await getLiveTabIds();
	const orphans = liveTabs
		? ops.filter((op) => !liveTabs.has(op.tabId))
		: ops.filter((op) => Date.now() - op.createdAt > ORPHAN_OP_AGE_MS);

	return {any: true, orphanIds: orphans.map((op) => op.id)};
}

/**
 * Replaces the local copy with the in-memory solves and sessions, in one transaction so other tabs never see a
 * partial copy. The copy only counts as valid if no other tab has a change in flight when it is written.
 */
function writeSnapshot(userId: string, hash: string | null, rev: number, orphanOpIds: string[]) {
	const solves = getSolveDb().all();
	const sessions = getSessionDb().all();

	return enqueueWrite(
		'snapshot',
		async (db) => {
			await db.meta.delete('sync');
			await db.pendingOps.bulkDelete(orphanOpIds);
			await db.solves.clear();
			await db.sessions.clear();
			await db.solves.bulkAdd(solves);
			await db.sessions.bulkAdd(sessions);

			const changesInFlight =
				(await db.pendingOps.count()) || (await pendingSolvesFor(db, userId).count());
			await db.meta.put({
				key: 'sync',
				userId,
				hash,
				rev,
				valid: !changesInFlight,
				dataVersion: DATA_VERSION,
				updatedAt: Date.now(),
			});
		},
		() => {
			clearLocalDataStaleMark();
			postReplaced();
		},
	);
}

/**
 * Clears all local solves and sessions, in memory and in the local DB (e.g. on logout)
 */
export async function clearLocalData() {
	const userId = getActiveUserId();
	if (!userId) return;
	await flushWrites(1500);
	try {
		await clearStoredAccount(userId);
	} catch (error) {
		console.error('Could not clear local data', error);
	}

	getSolveDb().clear();
	getSessionDb().clear();
	clearAllSolveStatCache();
}

function delay(ms: number) {
	return new Promise<void>((resolve) => setTimeout(resolve, ms));
}
