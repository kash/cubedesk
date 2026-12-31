import {refreshSmartAlgorithmProgress} from '@/components/algorithms/util/init';
import {getMe, getStore} from '@/components/store';
import {postChanges} from '@/db/persist/broadcast';
import {
	getActiveUserId,
	getDatabase,
	ownsLocalData,
	PendingSolve,
	pendingSolvesFor,
} from '@/db/persist/database';
import {SOLVE_SYNC_LOCK, withLock} from '@/db/persist/locks';
import {asLocalSolves, refetchSolvesAndSessions, syncRequest} from '@/db/persist/sync';
import {enqueueWrite} from '@/db/persist/writes';
import {fetchSessionById, fetchSessions} from '@/db/sessions/query';
import {getSetting} from '@/db/settings/query';
import {setCurrentSession} from '@/db/settings/update';
import {applySolveChanges} from '@/db/solves/init';
import {fetchSolve, getLinkedDrillSolveIds} from '@/db/solves/query';
import {generateUUID} from '@/shared/code';
import {
	appendSmartGyro,
	encodeSmartGyro,
	smartGyroFromBase64,
	SmartGyroSample,
	smartGyroToBase64,
} from '@/shared/smart_gyro';
import {Solve} from '@/types/solve';
import {isOnline, onReconnect} from '@/util/online';
import {toastError} from '@/util/toast';
import {trpc} from '@/util/trpc';
import {TRPCClientError} from '@trpc/client';
import {liveQuery} from 'dexie';
import {useSyncExternalStore} from 'react';

let pendingIds = new Set<string>();
let syncing = false;
let retry: ReturnType<typeof setTimeout> | undefined;
let retryDelay = 2000;
let refresh = false;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

function notify() {
	listeners.forEach((listener) => listener());
}

export function usePendingSolves() {
	return useSyncExternalStore(
		subscribe,
		() => pendingIds.size,
		() => 0,
	);
}

export function useSolvePending(id: string | undefined) {
	return useSyncExternalStore(
		subscribe,
		() => !!id && pendingIds.has(id),
		() => false,
	);
}

export function usePracticeSyncing() {
	return useSyncExternalStore(
		subscribe,
		() => syncing,
		() => false,
	);
}

export async function queuePracticeChange(
	solve: Solve,
	change: 'create' | 'delete' | PendingSolve['patch'],
	gyro?: string | null,
) {
	const userId = getActiveUserId();
	if (!userId) return;
	const {id} = solve;
	const linkedIds =
		change === 'delete' && solve.is_smart_cube ? getLinkedDrillSolveIds(new Set([id])) : [];
	if (linkedIds.length) applySolveChanges([], linkedIds);
	const skipTrainer =
		change === 'create' && solve.is_smart_cube && !getSetting('record_smart_cube_cases');
	const snapshot = change === 'delete' ? null : {...solve};
	let saved = false;
	await enqueueWrite(
		'practice',
		async (db) => {
			if (linkedIds.length) await db.solves.bulkDelete(linkedIds);
			const previous = await db.pendingSolves.get([userId, id]);
			if (!snapshot && previous?.create && !previous.attempted) {
				await db.pendingSolves.delete([userId, id]);
				await db.solves.delete(id);
				return;
			}
			const patch = typeof change === 'string' ? {} : {...previous?.patch, ...change};
			const entry: PendingSolve = {
				userId,
				id,
				version: generateUUID(),
				solve: snapshot,
				create: change === 'create' || !!previous?.create,
				attempted: !!previous?.attempted,
				skipTrainer: previous?.skipTrainer ?? skipTrainer,
				gyro: gyro ?? previous?.gyro,
				patch,
			};
			await db.pendingSolves.put(entry);
			if (snapshot) await db.solves.put(snapshot);
			else await db.solves.delete(id);
		},
		() => {
			saved = true;
			postChanges([id, ...linkedIds], []);
		},
	);
	if (saved) return;
	if (getActiveUserId() !== userId) return;
	try {
		const result = await trpc.solve.sync.mutate({
			id,
			skipTrainer,
			includeTrainerSolves: true,
			deleted: !snapshot,
			create: change === 'create' ? {...solve, smart_gyro: gyro} : undefined,
			patch: typeof change === 'string' ? {} : change,
		});
		const me = getMe();
		if (me?.id !== userId || getActiveUserId() !== userId) return;
		if (result.trainerSolves?.length && fetchSolve(id)) {
			applySolveChanges(asLocalSolves(result.trainerSolves), []);
			void refreshSmartAlgorithmProgress();
		}
		if (result.refresh) await refetchSolvesAndSessions(me);
	} catch {
		toastError('Could not save this change on the device or sync it. Keep this tab open.');
	}
}

export async function appendGyroTail(id: string, tail: SmartGyroSample[]) {
	const userId = getActiveUserId();
	if (!userId) return;
	const db = getDatabase();
	if (db) {
		const saved = await db.transaction('rw', db.pendingSolves, async () => {
			const entry = await db.pendingSolves.get([userId, id]);
			if (!entry?.create || entry.attempted || !entry.gyro || entry.solve?.raw_time == null)
				return false;
			const data = appendSmartGyro(
				smartGyroFromBase64(entry.gyro),
				tail,
				Math.round(entry.solve.raw_time * 1000),
			);
			if (data) await db.pendingSolves.update([userId, id], {gyro: smartGyroToBase64(data)});
			return true;
		});
		if (saved) return;
	}
	if (isOnline() && getActiveUserId() === userId) {
		await trpc.solve.appendGyro.mutate({id, tail: smartGyroToBase64(encodeSmartGyro(tail))});
	}
}

async function upload(userId: string) {
	const db = getDatabase();
	if (!db || !ownsLocalData(userId)) return;
	const keys = await pendingSolvesFor(db, userId).primaryKeys();
	let failed = false;
	for (const key of keys) {
		if (!isOnline() || !ownsLocalData(userId)) return;
		const entry = await db.transaction('rw', db.pendingSolves, async () => {
			const change = await db.pendingSolves.get(key);
			if (change?.create && !change.attempted) {
				await db.pendingSolves.update(key, {attempted: true});
			}
			return change;
		});
		if (!entry || !ownsLocalData(userId)) continue;
		const {id, version, solve, create, patch, skipTrainer, gyro} = entry;
		try {
			const input = {
				id,
				skipTrainer,
				includeTrainerSolves: true,
				deleted: !solve,
				create: create && solve ? {...solve, smart_gyro: gyro} : undefined,
				patch,
			};
			const result = await syncRequest((opts) => trpc.solve.sync.mutate(input, opts));
			if (!ownsLocalData(userId)) return;
			const trainerSolves = asLocalSolves(result.trainerSolves ?? []);
			if (
				trainerSolves.length ||
				(result.refresh && create && solve?.is_smart_cube && !skipTrainer)
			) {
				void refreshSmartAlgorithmProgress();
			}
			const added = await db.transaction(
				'rw',
				[db.pendingSolves, db.meta, db.solves],
				async () => {
					if (!ownsLocalData(userId)) return;
					const current = await db.pendingSolves.get(key);
					if (current?.version === version) {
						await db.pendingSolves.delete(key);
					}
					const meta = await db.meta.get('sync');
					if (meta?.userId !== userId) {
						refresh = true;
						return;
					}
					if (!meta.valid || meta.rev !== result.rev - 1 || result.refresh) {
						await db.meta.update('sync', {valid: false});
						refresh = true;
						return;
					}
					await db.meta.update('sync', {rev: result.rev, hash: result.hash});
					if (!trainerSolves.length || !current?.solve) return;
					await db.solves.bulkPut(trainerSolves);
					return true;
				},
			);
			if (added && ownsLocalData(userId)) {
				applySolveChanges(trainerSolves, []);
				postChanges(
					trainerSolves.map((solve) => solve.id),
					[],
				);
			}
		} catch (error) {
			if (
				!(error instanceof TRPCClientError) ||
				!error.data ||
				[401, 403, 429].includes(error.data.httpStatus)
			) {
				throw error;
			}
			failed = true;
			console.error('Could not sync a solve', error);
		}
	}
	if (failed) throw new Error('Some changes are still waiting to sync');
}

async function sync(userId: string) {
	const db = getDatabase();
	if (!db || syncing || !isOnline() || !ownsLocalData(userId)) return;
	syncing = true;
	notify();
	try {
		do {
			await withLock(SOLVE_SYNC_LOCK, () => upload(userId));
			if (refresh && isOnline() && ownsLocalData(userId)) {
				const me = await syncRequest((opts) => trpc.user.me.query(undefined, opts));
				if (!me || me.id !== userId || !ownsLocalData(userId)) return;
				if (!getMe()?.email) getStore().dispatch({type: 'SET_ME', payload: {me}});
				refresh = false;
				await refetchSolvesAndSessions(me);
				if (ownsLocalData(userId) && !fetchSessionById(getSetting('session_id'))) {
					const recovered = fetchSessions().find(
						(session) => session.name === 'Offline practice',
					);
					if (recovered) setCurrentSession(recovered.id);
				}
			}
			retryDelay = 2000;
		} while (
			isOnline() &&
			ownsLocalData(userId) &&
			(await pendingSolvesFor(db, userId).count())
		);
	} catch (error) {
		if (isOnline() && ownsLocalData(userId)) {
			console.warn('Will retry solve sync', error);
			retry = setTimeout(() => {
				retry = undefined;
				void sync(userId);
			}, retryDelay);
			retryDelay = Math.min(60000, retryDelay * 2);
		}
	} finally {
		syncing = false;
		notify();
	}
}

export function startPracticeSync(userId: string, refreshAccount: boolean) {
	const db = getDatabase();
	if (!db) return;
	liveQuery(() => pendingSolvesFor(db, userId).primaryKeys()).subscribe({
		next(keys) {
			pendingIds = new Set(keys.map(([, id]) => id));
			notify();
			if (pendingIds.size && !retry) void sync(userId);
		},
		error(error) {
			console.error('Could not read pending solves', error);
		},
	});
	function reconnect() {
		clearTimeout(retry);
		retry = undefined;
		refresh = true;
		void sync(userId);
	}
	onReconnect(reconnect);
	if (refreshAccount && isOnline()) reconnect();
	document.addEventListener('visibilitychange', () => {
		if (pendingIds.size && !document.hidden && !retry) void sync(userId);
	});
}
