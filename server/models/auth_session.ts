import type {AuthSession, UserAccount} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {TRPCError} from '@trpc/server';

export type SessionClaims = Pick<AuthSession, 'id' | 'user_id'> & {expiresAt: number};

export function createAuthSession(user: Pick<UserAccount, 'id' | 'password'>, expiresAt: Date) {
	return getPrisma().$transaction(async (tx) => {
		const accounts = await tx.$queryRaw<{id: string}[]>`
			SELECT id FROM user_account WHERE id = ${user.id} AND password = ${user.password} FOR UPDATE
		`;
		if (!accounts.length) {
			throw new TRPCError({code: 'UNAUTHORIZED', message: 'Please log in again'});
		}

		await tx.authSession.deleteMany({
			where: {user_id: user.id, expires_at: {lte: new Date()}},
		});
		return tx.authSession.create({data: {user_id: user.id, expires_at: expiresAt}});
	});
}

export function sessionUserWhere(session: SessionClaims) {
	return {
		id: session.user_id,
		auth_sessions: {some: {id: session.id, expires_at: {gt: new Date()}}},
	};
}
