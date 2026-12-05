import {deactivateAllBanLogs} from '@/server/models/ban_log';
import {getOrCreateUserProfile} from '@/server/models/profile';
import {getUserById, updateUserAccountWithParams} from '@/server/models/user_account';
import {UserAccount} from '@/types/user';
import {Request} from 'express';
import jwt from 'jsonwebtoken';

const jwtSecret = (process as any).env.JWT_SECRET as string;

export function getSessionUserId(req: Request): string | null {
	const session = req.cookies.session;

	if (!session) {
		return null;
	}

	try {
		const output = jwt.verify(session, jwtSecret);
		if (output && typeof output === 'object' && typeof output.user_id === 'string') {
			return output.user_id;
		}
	} catch (e) {
		return null;
	}

	return null;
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
	const userId = getSessionUserId(req);

	if (!userId) {
		// User not logged in
		return null;
	}

	try {
		const me = await getUserById(userId);

		if (!me) {
			return null;
		}

		await clearExpiredBan(me);

		return me;
	} catch (e) {
		return null;
	}
}

export async function getMeWithCookieString(cookies: string | any): Promise<UserAccount | null> {
	if (!cookies || typeof cookies !== 'string' || !cookies.trim()) {
		return null;
	}

	const coo = cookies.split('; ');
	if (!coo || !coo.length) {
		return null;
	}

	const cookieMap: {[key: string]: string} = {};
	for (const c of coo) {
		const kv = c.split('=');
		if (!kv || kv.length !== 2) {
			continue;
		}

		cookieMap[kv[0]] = kv[1];
	}

	const session = cookieMap.session;
	if (!session || !session.trim()) {
		return null;
	}

	try {
		const output: any = jwt.verify(session, jwtSecret);
		if (output) {
			const user = await getUserById(output.user_id);
			if (!user) {
				return null;
			}

			const profile = await getOrCreateUserProfile(user);
			return {
				...user,
				profile,
			};
		}
	} catch (e) {
		return null;
	}

	return null;
}

export function getJwtString(user: UserAccount) {
	const payload = {
		user_id: user.id,
		createdAt: new Date().getTime(),
	};

	return jwt.sign(payload, jwtSecret);
}
