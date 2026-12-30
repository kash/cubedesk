import type {UserAccount} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {createAuthSession, SessionClaims, sessionUserWhere} from '@/server/models/auth_session';
import {deactivateAllBanLogs} from '@/server/models/ban_log';
import {updateUserAccountWithParams} from '@/server/models/user_account';
import {Request, Response} from 'express';
import jwt from 'jsonwebtoken';

const sessionLifetimeSeconds = 24 * 86_400;
const sessionAudience = 'cubedesk-session';
const sessionCookie = {
	httpOnly: true,
	sameSite: 'lax' as const,
	path: '/',
	secure:
		process.env.ENV === 'production' ||
		process.env.NODE_ENV === 'production' ||
		process.env.HTTPS === 'true' ||
		process.env.BASE_URI?.startsWith('https:') === true,
};

export async function issueSession(res: Response, user: Pick<UserAccount, 'id' | 'password'>) {
	const secret = process.env.JWT_SECRET;
	if (!secret) {
		throw new Error('JWT_SECRET is required');
	}

	const exp = Math.floor(Date.now() / 1000) + sessionLifetimeSeconds;
	const session = await createAuthSession(user, new Date(exp * 1000));
	const token = jwt.sign({exp}, secret, {
		algorithm: 'HS256',
		audience: sessionAudience,
		subject: user.id,
		jwtid: session.id,
	});
	res.cookie('session', token, {...sessionCookie, maxAge: exp * 1000 - Date.now()});
}

export function clearSessionCookie(res: Response) {
	res.clearCookie('session', sessionCookie);
}

export function verifySessionToken(token: unknown): SessionClaims | null {
	if (typeof token !== 'string' || !process.env.JWT_SECRET) {
		return null;
	}

	try {
		const payload = jwt.verify(token, process.env.JWT_SECRET, {
			algorithms: ['HS256'],
			audience: sessionAudience,
		});
		if (
			typeof payload === 'string' ||
			typeof payload.sub !== 'string' ||
			typeof payload.jti !== 'string' ||
			payload.jti.startsWith('mcp:') ||
			typeof payload.exp !== 'number'
		) {
			return null;
		}
		return {id: payload.jti, user_id: payload.sub, expiresAt: payload.exp * 1000};
	} catch {
		return null;
	}
}

export async function clearExpiredBan(user: {id: string; banned_until?: Date | null}) {
	if (!user.banned_until || new Date() <= new Date(user.banned_until)) {
		return;
	}

	user.banned_until = null;
	await Promise.all([
		updateUserAccountWithParams(user.id, {
			banned_until: null,
			banned_forever: false,
		}),
		deactivateAllBanLogs(user.id),
	]);
}

// Returns the FULL user row (password hash) for server-side use only
export async function getMe(req: Request) {
	const session = verifySessionToken(req.cookies.session);
	if (!session) {
		return null;
	}

	const me = await getPrisma().userAccount.findUnique({where: sessionUserWhere(session)});
	if (me) {
		await clearExpiredBan(me);
	}
	return me;
}
