import type {PrismaClient} from '@/generated/prisma/client';
import type {SolveInput} from '@/types/solve';
import {createMatchSolve} from '@/server/match/update/solve';
import {practiceChange, syncPracticeChange} from '@/server/models/practice';
import {
	createSolve,
	deleteSolve,
	getBasicSolve,
	getOwnedSolve,
	getSolveByShareCode,
	miniSolveSelect,
	shareSolve,
	updateSolve,
} from '@/server/models/solve';
import {createSolveView} from '@/server/models/solve_view';
import {updateUserAccountWithParams} from '@/server/models/user_account';
import {allowView} from '@/server/services/rate_limit';
import {protectedProcedure, publicProcedure, router} from '@/server/trpc/trpc';
import {serializeSolveTimestamps} from '@/server/util/serialize';
import {
	getSharedSolveAnalysis,
	getSolveMethodSteps,
	prepareSmartSolve,
} from '@/server/util/solve/solve_method';
import {isMatchType} from '@/shared/match/consts';
import {TRPCError} from '@trpc/server';
import {z} from 'zod';

// Mirrors the old MiniSolveFragment so the list payload stays lean
const LAST_SOLVE_AT_REFRESH_MS = 60 * 60 * 1000;

export const solveInputSchema = z.object({
	id: z.string().nullish(),
	time: z.number().nullish(),
	raw_time: z.number().nullish(),
	event_type: z.string().nullish(),
	scramble: z.string().nullish(),
	game_session_id: z.string().nullish(),
	session_id: z.string().nullish(),
	started_at: z.number().int().nullish(),
	ended_at: z.number().int().nullish(),
	dnf: z.boolean().nullish(),
	plus_two: z.boolean().nullish(),
	bulk: z.boolean().nullish(),
	notes: z.string().nullish(),
	from_timer: z.boolean().nullish(),
	trainer_name: z.string().nullish(),
	is_smart_cube: z.boolean().nullish(),
	training_session_id: z.string().nullish(),
	smart_device_id: z.string().nullish(),
	match_id: z.string().nullish(),
	match_participant_id: z.string().nullish(),
	smart_turn_count: z.number().int().nullish(),
	smart_turns: z.string().nullish(),
	inspection_time: z.number().nullish(),
});

type OwnedSolveRefs = Pick<SolveInput, 'session_id' | 'game_session_id' | 'smart_device_id'>;

async function assertSolveRefsOwned(prisma: PrismaClient, userId: string, refs: OwnedSolveRefs) {
	const [sessions, gameSessions, smartDevices] = await Promise.all([
		refs.session_id ? prisma.session.count({where: {id: refs.session_id, user_id: userId}}) : 1,
		refs.game_session_id
			? prisma.gameSession.count({where: {id: refs.game_session_id, user_id: userId}})
			: 1,
		refs.smart_device_id
			? prisma.smartDevice.count({where: {id: refs.smart_device_id, user_id: userId}})
			: 1,
	]);

	if (!sessions || !gameSessions || !smartDevices) {
		throw new TRPCError({code: 'NOT_FOUND'});
	}
}

async function assertMatchEditable(prisma: PrismaClient, matchId: string, userId: string) {
	const participant = await prisma.matchParticipant.findUnique({
		where: {
			match_id_user_id: {
				match_id: matchId,
				user_id: userId,
			},
		},
		select: {
			id: true,
			match: {
				select: {
					ended_at: true,
					match_session: {select: {rated: true, match_type: true}},
				},
			},
		},
	});
	const match = participant?.match;

	if (!match || !isMatchType(match.match_session.match_type)) {
		throw new TRPCError({code: 'NOT_FOUND'});
	}

	if (match.match_session.rated) {
		throw new TRPCError({code: 'BAD_REQUEST', message: 'Rated results cannot be edited'});
	}

	if (match.ended_at) {
		throw new TRPCError({code: 'BAD_REQUEST', message: 'This match has ended'});
	}
}

export const solveRouter = router({
	sync: protectedProcedure
		.input(practiceChange)
		.mutation(({ctx, input}) => syncPracticeChange(ctx.prisma, ctx.user.id, input)),

	list: protectedProcedure.query(async ({ctx}) => {
		const solves = await ctx.prisma.solve.findMany({
			where: {
				user_id: ctx.user.id,
				game_session_id: null,
			},
			select: miniSolveSelect,
		});

		return solves.map(serializeSolveTimestamps);
	}),

	create: protectedProcedure.input(solveInputSchema).mutation(async ({ctx, input}) => {
		const {user} = ctx;

		await assertSolveRefsOwned(ctx.prisma, user.id, input);

		input.match_participant_id = null;
		input.bulk = false;
		const lastSolveAtIsStale =
			!user.last_solve_at ||
			Date.now() - user.last_solve_at.getTime() > LAST_SOLVE_AT_REFRESH_MS;
		const solve = prepareSmartSolve(input);
		const [createdSolve] = await Promise.all([
			input.match_id
				? createMatchSolve(input.match_id, user.id, solve)
				: createSolve(user.id, solve),
			lastSolveAtIsStale &&
				updateUserAccountWithParams(user.id, {
					last_solve_at: new Date(),
				}),
		]);

		return serializeSolveTimestamps(createdSolve);
	}),

	get: protectedProcedure.input(z.object({id: z.string()})).query(async ({ctx, input}) => {
		const solve = await getOwnedSolve(input.id, ctx.user.id);
		if (!solve) {
			throw new TRPCError({code: 'NOT_FOUND'});
		}

		return {
			...serializeSolveTimestamps(solve),
			solve_method_steps: getSolveMethodSteps(solve),
		};
	}),

	share: protectedProcedure.input(z.object({id: z.string()})).mutation(async ({ctx, input}) => {
		const solve = await shareSolve(input.id, ctx.user.id);
		if (!solve?.share_code) {
			throw new TRPCError({code: 'NOT_FOUND'});
		}
		return solve.share_code;
	}),

	getByShareCode: publicProcedure
		.input(z.object({shareCode: z.string().min(1).max(64)}))
		.query(async ({ctx, input}) => {
			const solve = await getSolveByShareCode(input.shareCode);

			if (!solve) {
				throw new TRPCError({code: 'NOT_FOUND'});
			}

			if (
				ctx.user?.id !== solve.user_id &&
				(await allowView('solve', solve.id, ctx.ipAddress, ctx.user?.id))
			) {
				await createSolveView(ctx.user, solve);
			}

			return {
				time: solve.time,
				event_type: solve.event_type ?? '',
				scramble: solve.scramble ?? '',
				dnf: solve.dnf,
				plus_two: solve.plus_two,
				ended_at: solve.ended_at === null ? null : Number(solve.ended_at),
				user: solve.user,
				analysis: getSharedSolveAnalysis(solve),
			};
		}),

	update: protectedProcedure
		.input(
			z.object({
				id: z.string(),
				input: solveInputSchema,
			}),
		)
		.mutation(async ({ctx, input}) => {
			const solve = await getBasicSolve(input.id, ctx.user.id);
			if (!solve) {
				throw new TRPCError({code: 'NOT_FOUND'});
			}

			if (solve.match_id) {
				await assertMatchEditable(ctx.prisma, solve.match_id, ctx.user.id);
			}

			const {session_id, game_session_id, smart_device_id} = input.input;
			await assertSolveRefsOwned(ctx.prisma, ctx.user.id, {
				session_id: session_id !== solve.session_id ? session_id : null,
				game_session_id: game_session_id !== solve.game_session_id ? game_session_id : null,
				smart_device_id: smart_device_id !== solve.smart_device_id ? smart_device_id : null,
			});

			// These fields can't be updated by the user
			const data = {
				...input.input,
				bulk: solve.bulk,
				from_timer: solve.from_timer,
				match_id: solve.match_id,
				match_participant_id: solve.match_participant_id,
			};

			const updated = await updateSolve(ctx.user.id, input.id, {
				...solve,
				...data,
			} as Partial<SolveInput>);

			return serializeSolveTimestamps(updated);
		}),

	delete: protectedProcedure
		.input(
			z.object({
				id: z.string(),
			}),
		)
		.mutation(async ({ctx, input}) => {
			const solve = await ctx.prisma.solve.findUnique({
				where: {id: input.id, user_id: ctx.user.id, match_id: null},
				select: {
					id: true,
					user_id: true,
				},
			});

			if (!solve) {
				throw new TRPCError({code: 'NOT_FOUND'});
			}

			const deleted = await deleteSolve(solve);

			return serializeSolveTimestamps(deleted);
		}),
});
