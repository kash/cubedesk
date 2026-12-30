import type {UserAccount} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {TRPCError} from '@trpc/server';
import {createHash, randomBytes} from 'node:crypto';

export const moderationOwnerId = '21fd5c8e-4c01-427a-8fec-871dc7649fe9';
const ownerSessions = {user_id: moderationOwnerId, id: {startsWith: 'mcp:'}};

function sessionId(token: string, mode: 'read' | 'write') {
	return 'mcp:' + mode + ':' + createHash('sha256').update(token).digest('hex');
}

export async function authenticateModerationToken(token: string) {
	if (!/^cdm_[A-Za-z0-9_-]{43}$/.test(token)) return null;
	const session = await getPrisma().authSession.findFirst({
		where: {
			id: {in: [sessionId(token, 'read'), sessionId(token, 'write')]},
			user_id: moderationOwnerId,
			expires_at: {gt: new Date()},
		},
		select: {id: true, user: true},
	});
	if (!session) return null;
	const {user} = session;
	if (
		!user.admin ||
		user.id !== moderationOwnerId ||
		user.banned_forever ||
		(user.banned_until && user.banned_until > new Date())
	) {
		return null;
	}
	return {user, allowWrites: session.id.startsWith('mcp:write:')};
}

export async function getModerationAccess() {
	const session = await getPrisma().authSession.findFirst({
		where: {...ownerSessions, expires_at: {gt: new Date()}},
		select: {id: true, expires_at: true},
	});
	return {
		expiresAt: session?.expires_at ?? null,
		allowWrites: session?.id.startsWith('mcp:write:') ?? false,
	};
}

export function changeModerationAccess(
	user: Pick<UserAccount, 'id' | 'password' | 'email'>,
	mode: 'read' | 'write' | 'revoke',
) {
	return getPrisma().$transaction(async (tx) => {
		const [owner] = await tx.$queryRaw<{id: string}[]>`
			SELECT id FROM user_account
			WHERE id = ${moderationOwnerId} AND id = ${user.id} AND admin
				AND password = ${user.password} AND NOT banned_forever
				AND (banned_until IS NULL OR banned_until <= NOW())
			FOR UPDATE
		`;
		if (!owner) throw new TRPCError({code: 'FORBIDDEN'});
		await tx.authSession.deleteMany({where: ownerSessions});
		await tx.actionLog.create({
			data: {
				user_email: user.email,
				action_type: mode === 'revoke' ? 'mcp.revoke' : 'mcp.issue',
				action_details: JSON.stringify({adminId: owner.id, mode}),
			},
		});
		if (mode === 'revoke') return null;
		const token = 'cdm_' + randomBytes(32).toString('base64url');
		const expiresAt = new Date(Date.now() + 30 * 86400000);
		await tx.authSession.create({
			data: {id: sessionId(token, mode), user_id: owner.id, expires_at: expiresAt},
		});
		return {token, expiresAt};
	});
}
