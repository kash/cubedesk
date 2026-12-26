import {disconnectUserSockets} from '@/server/match/init';
import {claimForgotPassword, createForgotPassword, getForgotPassword} from '@/server/models/forgot_password';
import {getUserByEmail, updateUserAccountPassword} from '@/server/models/user_account';
import {reportError} from '@/server/services/errors';
import {sendEmailWithTemplate} from '@/server/services/ses';
import {publicProcedure, router} from '@/server/trpc/trpc';
import {issueSession} from '@/server/util/auth';
import {TRPCError} from '@trpc/server';
import {z} from 'zod';

function forgotPasswordLessThan15Min(fp: {created_at: Date | string}) {
	const createdAt = new Date(fp.created_at);
	const FIFTEEN_MIN = 15 * 60 * 1000;

	return Date.now() - createdAt.getTime() < FIFTEEN_MIN;
}

function isValidForgotPasswordCode(
	fp: {code: string; claimed: boolean; created_at: Date | string} | undefined,
	code: string,
) {
	return Boolean(fp && !fp.claimed && fp.code === code && forgotPasswordLessThan15Min(fp));
}

const emailInput = z.object({
	email: z.string(),
});

const codeInput = emailInput.extend({
	code: z.string(),
});

export const forgotPasswordRouter = router({
	// Always succeeds so the response doesn't reveal whether the email exists
	sendCode: publicProcedure.input(emailInput).mutation(async ({input}) => {
		const user = await getUserByEmail(input.email);

		if (user) {
			const fp = await createForgotPassword(user);

			sendEmailWithTemplate(user, 'Reset Your CubeDesk Password', 'forgot_password', {
				code: fp.code,
				message: 'Please use the code below to reset your password:',
			}).catch((error) => reportError('Could not send forgot password email', error));
		}
	}),

	checkCode: publicProcedure.input(codeInput).mutation(async ({input}): Promise<boolean> => {
		const user = await getUserByEmail(input.email);

		if (!user) {
			return false;
		}

		const fp = (await getForgotPassword(user))[0];

		return isValidForgotPasswordCode(fp, input.code);
	}),

	updatePassword: publicProcedure
		.input(
			codeInput.extend({
				password: z.string().min(8),
			})
		)
		.mutation(async ({ctx, input}) => {
			const user = await getUserByEmail(input.email);

			if (!user) {
				throw new TRPCError({code: 'BAD_REQUEST', message: 'Invalid code'});
			}

			const fp = (await getForgotPassword(user))[0];
			if (!fp || !isValidForgotPasswordCode(fp, input.code)) {
				throw new TRPCError({code: 'BAD_REQUEST', message: 'Invalid code'});
			}

			await claimForgotPassword(fp);
			const updated = await updateUserAccountPassword(user, input.password);
			disconnectUserSockets(updated.id);
			await issueSession(ctx.res, updated);

			// The row from getUserByEmail includes full integrations (OAuth
			// tokens) and the password hash — never return it
			return {id: user.id};
		}),
});
