import type {Session} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {BULK_SYNC_TX, recordDeletions, withSyncRev} from '@/server/models/sync';
import uniqid from 'uniqid';

export function getSessionById(id: string) {
	return getPrisma().session.findUnique({
		where: {
			id,
		},
	});
}

export function getSessionsByUserId(userId: string) {
	return getPrisma().session.findMany({
		where: {
			user_id: userId,
		},
		orderBy: [
			{
				order: 'asc',
			},
			{
				created_at: 'desc',
			},
		],
	});
}

export function getSessionsByIds(userId: string, ids: string[]) {
	return getPrisma().session.findMany({
		where: {
			user_id: userId,
			id: {
				in: ids,
			},
		},
	});
}

export function createSession(userId: string, input: {id?: string; name: string}) {
	return withSyncRev(userId, (tx, rev) =>
		tx.session.create({
			data: {
				id: uniqid('se-'),
				...input,
				user_id: userId,
				order: 0,
				rev,
			},
		}),
	);
}

export function updateSession(userId: string, id: string, input: {name?: string; order?: number}) {
	return withSyncRev(userId, (tx, rev) =>
		tx.session.update({
			where: {
				id,
			},
			data: {...input, rev},
		}),
	);
}

export function deleteSession(userId: string, id: string) {
	return withSyncRev(userId, async (tx, rev) => {
		const deleted = await tx.session.delete({
			where: {
				id,
			},
		});
		await recordDeletions(tx, userId, 'session', [id], rev);

		return deleted;
	}, BULK_SYNC_TX);
}

export function moveSolvesBetweenSessions(userId: string, oldSessionId: string, newSessionId: string) {
	return withSyncRev(userId, (tx, rev) =>
		tx.solve.updateMany({
			where: {
				user_id: userId,
				session_id: oldSessionId,
			},
			data: {
				session_id: newSessionId,
				rev,
			},
		}),
		BULK_SYNC_TX,
	);
}

export async function updateOrderOfSessionsForUser(userId: string) {
	const sessions = await getSessionsByUserId(userId);
	return updateOrderOfSessions(userId, sessions);
}

export function updateOrderOfSessions(userId: string, sessions: Session[]): Promise<Session[]> {
	return withSyncRev(userId, (tx, rev) =>
		Promise.all(
			sessions.map((session, index) =>
				tx.session.update({
					where: {
						id: session.id,
					},
					data: {
						order: index,
						rev,
					},
				}),
			),
		),
	);
}
