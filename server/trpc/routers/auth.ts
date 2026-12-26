import {disconnectSessionSockets} from '@/server/match/init';
import {getUserByEmail} from '@/server/models/user_account';
import {publicProcedure, router} from '@/server/trpc/trpc';
import {clearSessionCookie, issueSession, verifySessionToken} from '@/server/util/auth';
import {checkPassword} from '@/server/util/password';
import {TRPCError} from '@trpc/server';
import {z} from 'zod';

export const authRouter = router({
	logIn: publicProcedure
		.input(
			z.object({
				email: z.string(),
				password: z.string(),
			}),
		)
		.mutation(async ({ctx, input}) => {
			const user = await getUserByEmail(input.email);
			if (!user) {
				throw new TRPCError({code: 'BAD_REQUEST', message: 'Invalid login'});
			}

			const goodPass = await checkPassword(input.password, user.password);
			if (!goodPass) {
				throw new TRPCError({code: 'BAD_REQUEST', message: 'Invalid login'});
			}

			await issueSession(ctx.res, user);

			// The row from getUserByEmail includes full integrations (OAuth
			// tokens) and the password hash — never return it. The client only
			// needs the id.
			return {id: user.id};
		}),

	logOut: publicProcedure.mutation(async ({ctx}) => {
		const session = verifySessionToken(ctx.req.cookies.session);
		if (session) {
			await ctx.prisma.authSession.deleteMany({
				where: {id: session.id, user_id: session.user_id},
			});
			disconnectSessionSockets(session.id);
		}
		clearSessionCookie(ctx.res);

		return ctx.user ? {id: ctx.user.id} : null;
	}),
});
