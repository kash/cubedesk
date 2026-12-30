import type {DemoTrainerSettings} from '@/db/trainer/init';
import {Session} from '@/types/session';
import {Solve} from '@/types/solve';
import Dexie, {type EntityTable} from 'dexie';

/**
 * Bumping this makes every client discard its local copy and refetch from the server. The local DB is only a cache of
 * server data, so schema changes should bump this rather than write data-migrating upgrade functions.
 */
export const DATA_VERSION = 3;

export interface PendingSolve {
	userId: string;
	id: string;
	version: string;
	solve: Solve | null;
	create: boolean;
	attempted: boolean;
	skipTrainer?: boolean;
	gyro?: string | null;
	patch: Partial<Pick<Solve, 'dnf' | 'plus_two' | 'notes' | 'scramble'>>;
}

export interface SyncMeta {
	key: 'sync';
	userId: string;
	// The server's offline_hash that the local snapshot corresponds to
	hash: string | null;
	// The server's sync revision that the local snapshot includes every change up to. Missing on copies saved before
	// incremental sync, which are replaced by a full download.
	rev?: number | null;
	// Set to false whenever local data may have diverged from the server, forcing a refetch on next load
	valid: boolean;
	dataVersion: number;
	updatedAt: number;
}

/**
 * A local change whose server mutation has not been reflected in the offline hash yet. Rows left behind by a closed
 * tab mean the server may have changed without other devices being told.
 */
export interface PendingOp {
	id: string;
	tabId: string;
	kind: string;
	createdAt: number;
}

export function pendingSolvesFor(db: CubedeskDb, userId: string) {
	return db.pendingSolves.where('userId').equals(userId);
}

export class CubedeskDb extends Dexie {
	solves!: EntityTable<Solve, 'id'>;
	sessions!: EntityTable<Session, 'id'>;
	meta!: EntityTable<SyncMeta, 'key'>;
	pendingOps!: EntityTable<PendingOp, 'id'>;
	pendingSolves!: Dexie.Table<PendingSolve, [string, string]>;
	demoSolves!: EntityTable<Solve, 'id'>;
	demoTrainerSettings!: EntityTable<DemoTrainerSettings, 'id'>;

	constructor() {
		super('cubedesk');

		// Secondary indexes are unused for now, but allow loading solves lazily by session and event type later
		this.version(1).stores({
			solves: 'id, session_id, [session_id+started_at], [cube_type+started_at]',
			sessions: 'id',
			meta: 'key',
			pendingOps: 'id, tabId',
		});
		// cube_type was renamed to event_type. Solves stored before then are discarded by the DATA_VERSION bump.
		this.version(2).stores({
			solves: 'id, session_id, [session_id+started_at], [event_type+started_at]',
		});
		this.version(3).stores({
			demoSolves: 'id',
		});
		this.version(4).stores({
			demoTrainerSettings: 'id',
		});

		this.version(5).stores({
			pendingSolves: '[userId+id], userId',
		});

		// A newer version of the app was opened in another tab. Let it upgrade, and stop persisting from this one.
		this.on('versionchange', () => {
			this.close();
			disablePersistence('versionchange');
		});
	}
}

let database: CubedeskDb | null = null;
let disabledReason: string | null = null;

/**
 * Returns the local database, or null when local persistence is unavailable (server, no IndexedDB, demo mode, or
 * after a storage failure in this tab). Callers must treat null as "memory only".
 */
export function getDatabase(): CubedeskDb | null {
	if (disabledReason) {
		return null;
	}

	return openDatabase();
}

/**
 * Returns the local database even in demo mode, for the logged-out solves kept until the user signs in
 */
export function getDemoDatabase(): CubedeskDb | null {
	if (disabledReason && disabledReason !== 'demo') {
		return null;
	}

	return openDatabase();
}

function openDatabase(): CubedeskDb | null {
	if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
		return null;
	}

	database ??= new CubedeskDb();
	return database;
}

export function disablePersistence(reason: string) {
	if (disabledReason) {
		return;
	}

	disabledReason = reason;
	if (reason !== 'demo') {
		console.warn(`Local data persistence disabled: ${reason}`);
	}
}

// The signed-in user whose data this tab persists. Null in demo mode and before init.
let activeUserId: string | null = null;

export function getActiveUserId() {
	return activeUserId;
}

export function setActiveUserId(userId: string | null) {
	activeUserId = userId;
}

export const ACCOUNT_KEY = 'cubedesk.activeAccount';

export function ownsLocalData(userId: string) {
	try {
		return userId === activeUserId && localStorage.getItem(ACCOUNT_KEY) === userId;
	} catch {
		return false;
	}
}

export async function clearStoredAccount(userId: string) {
	const db = openDatabase();
	if (!db) {
		throw new Error('IndexedDB unavailable');
	}

	await db.transaction('rw', [db.meta, db.pendingOps, db.solves, db.sessions], async () => {
		const meta = await db.meta.get('sync');
		if (meta?.userId !== userId) {
			return;
		}

		await Promise.all([
			db.meta.delete('sync'),
			db.pendingOps.clear(),
			db.solves.clear(),
			db.sessions.clear(),
		]);
	});
}
