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
import {refetchSolvesAndSessions} from '@/db/persist/sync';
import {enqueueWrite} from '@/db/persist/writes';
import {fetchSessionById, fetchSessions} from '@/db/sessions/query';
import {getSetting} from '@/db/settings/query';
import {setCurrentSession} from '@/db/settings/update';
import {generateUUID} from '@/shared/code';
import {Solve} from '@/types/solve';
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
) {
	const userId = getActiveUserId();
	if (!userId) return;
	const {id} = solve;
	const snapshot = change === 'delete' ? null : {...solve};
	let saved = false;
	await enqueueWrite(
		'practice',
		async (db) => {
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
				patch,
			};
			await db.pendingSolves.put(entry);
			if (snapshot) await db.solves.put(snapshot);
			else await db.solves.delete(id);
		},
		() => {
			saved = true;
			postChanges([id], []);
		},
	);
	if (saved) return;
	if (getActiveUserId() !== userId) return;
	try {
		await trpc.solve.sync.mutate({
			id,
			deleted: !snapshot,
			create: change === 'create' ? solve : undefined,
			patch: typeof change === 'string' ? {} : change,
		});
	} catch {
		toastError('Could not save this change on the device or sync it. Keep this tab open.');
	}
}

async function upload(userId: string) {
	const db = getDatabase();
	if (!db || !ownsLocalData(userId)) return;
	const keys = await pendingSolvesFor(db, userId).primaryKeys();
	let failed = false;
	for (const key of keys) {
		if (!navigator.onLine || !ownsLocalData(userId)) return;
		const entry = await db.transaction('rw', db.pendingSolves, async () => {
			const change = await db.pendingSolves.get(key);
			if (change?.create && !change.attempted) {
				await db.pendingSolves.update(key, {attempted: true});
			}
			return change;
		});
		if (!entry || !ownsLocalData(userId)) continue;
		const {id, version, solve, create, patch} = entry;
		try {
			const result = await trpc.solve.sync.mutate({
				id,
				deleted: !solve,
				create: create && solve ? solve : undefined,
				patch,
			});
			if (!ownsLocalData(userId)) return;
			await db.transaction('rw', [db.pendingSolves, db.meta], async () => {
				if (!ownsLocalData(userId)) return;
				if ((await db.pendingSolves.get(key))?.version === version) {
					await db.pendingSolves.delete(key);
				}
				const meta = await db.meta.get('sync');
				if (meta?.userId !== userId) {
					refresh = true;
					return;
				}
				if (meta.valid && meta.rev === result.rev - 1 && !result.refresh) {
					await db.meta.update('sync', {rev: result.rev, hash: result.hash});
				} else {
					await db.meta.update('sync', {valid: false});
					refresh = true;
				}
			});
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
	if (!db || syncing || !navigator.onLine || !ownsLocalData(userId)) return;
	syncing = true;
	notify();
	try {
		do {
			await withLock(SOLVE_SYNC_LOCK, () => upload(userId));
			if (refresh && ownsLocalData(userId)) {
				const me = await trpc.user.me.query();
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
			navigator.onLine &&
			ownsLocalData(userId) &&
			(await pendingSolvesFor(db, userId).count())
		);
	} catch (error) {
		console.warn('Will retry solve sync', error);
		if (navigator.onLine && ownsLocalData(userId)) {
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

export function startPracticeSync(userId: string) {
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
	window.addEventListener('online', () => {
		clearTimeout(retry);
		retry = undefined;
		refresh = true;
		void sync(userId);
	});
	document.addEventListener('visibilitychange', () => {
		if (pendingIds.size && !document.hidden && !retry) void sync(userId);
	});
}
