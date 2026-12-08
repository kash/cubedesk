import {Prisma} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';

export type SyncRecordKind = 'solve' | 'session';

type SyncTx = Prisma.TransactionClient;

/**
 * Every change to a user's solves or sessions is stamped with the user's next sync revision, so clients can fetch only
 * what changed since the revision they last synced at (see getSyncChanges).
 *
 * The increment locks the user's row until the transaction commits, which serializes that user's changes: once a
 * revision is visible, every change stamped with it or a lower one is visible too.
 */
export async function nextSyncRev(tx: SyncTx, userId: string): Promise<number> {
	const user = await tx.userAccount.update({
		where: {id: userId},
		data: {sync_rev: {increment: 1}},
		select: {sync_rev: true},
	});

	return user.sync_rev;
}

// Changes to many solves at once can outlast the default transaction timeout
export const BULK_SYNC_TX = {timeout: 120_000, maxWait: 10_000};

export function withSyncRev<T>(
	userId: string,
	change: (tx: SyncTx, rev: number) => Promise<T>,
	options?: {timeout?: number; maxWait?: number},
): Promise<T> {
	return getPrisma().$transaction(
		async (tx) => change(tx, await nextSyncRev(tx, userId)),
		options,
	);
}

/**
 * Records deletions, so clients syncing from an older revision learn about them. Deleting a session also deletes its
 * solves, which get no records of their own: clients drop the solves of a deleted session themselves.
 */
export function recordDeletions(
	tx: SyncTx,
	userId: string,
	kind: SyncRecordKind,
	recordIds: string[],
	rev: number,
) {
	if (!recordIds.length) {
		return Promise.resolve({count: 0});
	}

	return tx.syncTombstone.createMany({
		data: recordIds.map((record_id) => ({user_id: userId, kind, record_id, rev})),
	});
}

export async function getSyncRev(userId: string): Promise<number> {
	const user = await getPrisma().userAccount.findUnique({
		where: {id: userId},
		select: {sync_rev: true},
	});

	return user?.sync_rev ?? 0;
}
