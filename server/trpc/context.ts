import type {CreateExpressContextOptions} from '@trpc/server/adapters/express';
import {ErrorMessage} from '@/server/constants/errors';
import {getPrisma} from '@/server/database';
import {getMe} from '@/server/util/auth';
import {getClientIp} from '@/server/util/client_ip';
import {TRPCError} from '@trpc/server';

const BANNED_ALLOWED_PATHS = ['auth.logOut', 'user.deleteAccount'];

export async function createTRPCContext({
	req,
	res,
	info,
}: Pick<CreateExpressContextOptions, 'req' | 'res'> &
	Partial<Pick<CreateExpressContextOptions, 'info'>>) {
	const user = await getMe(req);
	const expectedUserId = req.headers['x-cubedesk-user-id'];
	if (expectedUserId && expectedUserId !== user?.id) {
		throw new TRPCError({code: 'UNAUTHORIZED', message: 'Please sign in again'});
	}

	const ipAddress = getClientIp(req);
	const bannedAllowed =
		!!info?.calls.length &&
		info.calls.every((call) => BANNED_ALLOWED_PATHS.includes(call.path));

	if (user && (user.banned_until || user.banned_forever) && !bannedAllowed) {
		throw new TRPCError({
			code: 'FORBIDDEN',
			message: ErrorMessage.BANNED,
		});
	}

	return {
		user,
		ipAddress,
		req,
		res,
		prisma: getPrisma(),
	};
}

export type TRPCContext = Awaited<ReturnType<typeof createTRPCContext>>;
