import type {TRPCContext} from '@/server/trpc/context';
import {allowRequest, RateLimit} from '@/server/services/rate_limit';
import {initTRPC, TRPCError} from '@trpc/server';

const t = initTRPC.context<TRPCContext>().create();

export const router = t.router;

const limits: Record<string, RateLimit> = {
	'auth.logIn': 'login',
	'user.create': 'signup',
	'user.updatePassword': 'password',
	'moderationAccess.issue': 'password',
	'forgotPassword.sendCode': 'resetEmail',
	'forgotPassword.checkCode': 'resetCode',
	'forgotPassword.updatePassword': 'resetCode',
	'friendship.sendRequest': 'friends',
	'friendship.acceptRequest': 'friends',
	'challenge.create': 'challengeCreate',
	'challenge.start': 'challengeRound',
	'challenge.join': 'matchLookup',
	'match.guestInvite': 'matchLookup',
	'match.guestSolve': 'challengeRound',
	'match.byLinkCode': 'matchLookup',
	'match.bySpectateCode': 'matchLookup',
	'report.reportProfile': 'reports',
	'profile.uploadPfp': 'uploads',
	'profile.uploadHeader': 'uploads',
	'timerBackground.upload': 'uploads',
	'imports.run': 'imports',
	'demoSolve.import': 'imports',
	'demoSolve.create': 'demo',
	'integration.wcaProfile': 'wca',
};

export const publicProcedure = t.procedure.use(async ({ctx, next, path, getRawInput}) => {
	const scope = limits[path] ?? 'api';
	if (!(await allowRequest(scope, ctx.ipAddress, ctx.user?.id, getRawInput))) {
		throw new TRPCError({
			code: 'TOO_MANY_REQUESTS',
			message: 'Too many requests. Please try again later.',
		});
	}
	return next();
});

export const protectedProcedure = publicProcedure.use(({ctx, next}) => {
	if (!ctx.user) {
		throw new TRPCError({
			code: 'UNAUTHORIZED',
			message: 'You must be logged in to perform this action',
		});
	}

	return next({
		ctx: {
			...ctx,
			user: ctx.user,
		},
	});
});

export const adminProcedure = protectedProcedure.use(({ctx, next}) => {
	if (!ctx.user.admin) {
		throw new TRPCError({code: 'FORBIDDEN'});
	}

	return next();
});
