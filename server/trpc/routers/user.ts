import {clearAuthorizationCookies} from '@/server/integrations/authorization';
import {disconnectUserSockets} from '@/server/match/init';
import {createNotificationPreference} from '@/server/models/notification_preference';
import {createSetting} from '@/server/models/settings';
import {
	createUserAccount,
	getUserByEmail,
	getUserByUsername,
	swapOfflineHash,
	updateUserAccount,
	updateUserAccountPassword,
} from '@/server/models/user_account';
import {deleteUserAccount} from '@/server/resources/delete_account';
import {protectedProcedure, publicProcedure, router} from '@/server/trpc/trpc';
import {clearSessionCookie, issueSession} from '@/server/util/auth';
import {getPaginatedResponse} from '@/server/util/pagination/paginated_response';
import {checkPassword} from '@/server/util/password';
import {meUserSelect, PublicUser, publicUserSelect} from '@/types/user';
import {TRPCError} from '@trpc/server';
import {z} from 'zod';

async function validateUsername(username: string, currentUsername?: string) {
	if (username.length < 2) {
		throw new TRPCError({code: 'BAD_REQUEST', message: 'Username must be at least 2 characters long'});
	}

	if (username.length > 18) {
		throw new TRPCError({code: 'BAD_REQUEST', message: 'Username cannot be longer than 18 characters'});
	}

	if (!/^[a-zA-Z0-9_]+$/.test(username)) {
		throw new TRPCError({
			code: 'BAD_REQUEST',
			message: 'Username can only contain letters, numbers, and underscores',
		});
	}

	if (username.toLowerCase() !== currentUsername?.toLowerCase()) {
		const existing = await getUserByUsername(username);
		if (existing) {
			throw new TRPCError({code: 'BAD_REQUEST', message: 'That username is already in use'});
		}
	}
}

async function validateEmail(email: string, currentEmail?: string) {
	if (email.toLowerCase() !== currentEmail?.toLowerCase()) {
		const existing = await getUserByEmail(email);
		if (existing) {
			throw new TRPCError({code: 'BAD_REQUEST', message: 'That email address is already in use'});
		}
	}
}

const accountInput = z.object({
	email: z.string().min(1, 'Please fill out all of the required fields'),
	username: z.string().min(1, 'Please fill out all of the required fields'),
});

export const userRouter = router({
	importPrompt: protectedProcedure.query(async ({ctx}) => {
		const state = await ctx.prisma.userFeatureState.findUnique({
			where: {user_id: ctx.user.id},
			select: {import_prompt_hidden: true},
		});
		if (state?.import_prompt_hidden) return {visible: false};

		const importedSolve = await ctx.prisma.solve.findFirst({
			where: {user_id: ctx.user.id, bulk: true},
			select: {id: true},
		});
		return {visible: !importedSolve};
	}),

	dismissImportPrompt: protectedProcedure.mutation(async ({ctx}) => {
		await ctx.prisma.userFeatureState.upsert({
			where: {user_id: ctx.user.id},
			create: {user_id: ctx.user.id, import_prompt_hidden: true},
			update: {import_prompt_hidden: true},
		});
	}),

	discordPrompt: protectedProcedure.query(async ({ctx}) => {
		const state = await ctx.prisma.userFeatureState.findUnique({
			where: {user_id: ctx.user.id},
			select: {discord_prompt_hidden: true},
		});
		return {visible: !state?.discord_prompt_hidden};
	}),

	dismissDiscordPrompt: protectedProcedure.mutation(async ({ctx}) => {
		await ctx.prisma.userFeatureState.upsert({
			where: {user_id: ctx.user.id},
			create: {user_id: ctx.user.id, discord_prompt_hidden: true},
			update: {discord_prompt_hidden: true},
		});
	}),

	me: publicProcedure.query(({ctx}) => {
		if (!ctx.user) {
			return null;
		}

		return ctx.prisma.userAccount.findUnique({
			where: {
				id: ctx.user.id,
			},
			select: meUserSelect,
		});
	}),

	create: publicProcedure
		.input(
			accountInput.extend({
				password: z.string().min(8),
			})
		)
		.mutation(async ({ctx, input}) => {
			await validateEmail(input.email);
			await validateUsername(input.username);

			const user = await createUserAccount(
				input.email,
				input.username,
				input.password,
				ctx.ipAddress || ''
			);
			await createSetting(user);
			await createNotificationPreference(user);

			await issueSession(ctx.res, user);

			// Raw rows carry the password hash; the client only needs the id
			return {id: user.id};
		}),

	update: protectedProcedure.input(accountInput).mutation(async ({ctx, input}) => {
		await validateEmail(input.email, ctx.user.email);
		await validateUsername(input.username, ctx.user.username ?? undefined);

		const updated = await updateUserAccount(ctx.user.id, input.email, input.username);

		return {id: updated.id};
	}),

	updatePassword: protectedProcedure
		.input(
			z.object({
				old_password: z.string(),
				new_password: z.string().min(8),
			})
		)
		.mutation(async ({ctx, input}) => {
			const goodPass = await checkPassword(input.old_password, ctx.user.password);
			if (!goodPass) {
				throw new TRPCError({code: 'BAD_REQUEST', message: 'Incorrect old password'});
			}

			const updated = await updateUserAccountPassword(ctx.user, input.new_password);
			disconnectUserSockets(updated.id);
			await issueSession(ctx.res, updated);

			return {id: updated.id};
		}),

	deleteAccount: protectedProcedure.mutation(async ({ctx}) => {
		try {
			await deleteUserAccount(ctx.user.id);
			clearSessionCookie(ctx.res);
			clearAuthorizationCookies(ctx.res);
			return null;
		} catch (e) {
			throw new TRPCError({code: 'INTERNAL_SERVER_ERROR', message: 'Something went wrong on our side'});
		}
	}),

	updateOfflineHash: protectedProcedure
		.input(
			z.object({
				hash: z.string(),
				// When given, the hash only counts as applied if it was still this value (see swapOfflineHash).
				// Older clients omit it and set the hash unconditionally.
				expected: z.string().nullable().optional(),
			})
		)
		.mutation(async ({ctx, input}) => {
			if (input.expected === undefined) {
				await ctx.prisma.userAccount.update({
					where: {
						id: ctx.user.id,
					},
					data: {
						offline_hash: input.hash,
					},
				});

				return {applied: true};
			}

			const applied = await swapOfflineHash(ctx.user.id, input.hash, input.expected);
			return {applied};
		}),

	search: publicProcedure
		.input(
			z.object({
				page: z.number().int().min(0).default(0),
				pageSize: z.number().int().min(1).max(100).default(25),
				searchQuery: z.string().max(250).default(''),
			})
		)
		.query(({input}) =>
			getPaginatedResponse<PublicUser>({
				paginationArgs: input,
				tableName: 'userAccount',
				prismaPayload: {
					orderBy: [{username: 'asc'}, {id: 'asc'}],
					where: {
						username: {
							contains: input.searchQuery,
							mode: 'insensitive',
						},
					},
					select: publicUserSelect,
				},
			})
		),
});
