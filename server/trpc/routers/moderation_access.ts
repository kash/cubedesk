import {
	changeModerationAccess,
	getModerationAccess,
	moderationOwnerId,
} from '@/server/models/moderation_access';
import {adminProcedure, router} from '@/server/trpc/trpc';
import {checkPassword} from '@/server/util/password';
import {TRPCError} from '@trpc/server';
import {z} from 'zod';

const ownerProcedure = adminProcedure.use(({ctx, next}) => {
	ctx.res.set('Cache-Control', 'no-store');
	if (
		ctx.user.id !== moderationOwnerId ||
		!process.env.BASE_URI ||
		ctx.req.headers.origin !== new URL(process.env.BASE_URI).origin
	) {
		throw new TRPCError({code: 'FORBIDDEN'});
	}
	return next();
});

export const moderationAccessRouter = router({
	status: adminProcedure.query(async ({ctx}) => {
		ctx.res.set('Cache-Control', 'no-store');
		if (ctx.user.id !== moderationOwnerId) return null;
		return getModerationAccess();
	}),
	issue: ownerProcedure
		.input(z.strictObject({password: z.string().min(1).max(1024), allowWrites: z.boolean()}))
		.mutation(async ({ctx, input}) => {
			if (!(await checkPassword(input.password, ctx.user.password))) {
				throw new TRPCError({code: 'FORBIDDEN', message: 'Incorrect password.'});
			}
			return changeModerationAccess(ctx.user, input.allowWrites ? 'write' : 'read');
		}),
	revoke: ownerProcedure.mutation(({ctx}) => changeModerationAccess(ctx.user, 'revoke')),
});
