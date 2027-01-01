import type {PrismaClient} from '@/generated/prisma/client';
import type {SolveInput} from '@/types/solve';
import {SmartTimingSource, SolveMethod} from '@/generated/prisma/enums';
import {writeMatchSolve} from '@/server/match/update/solve';
import {practiceChange, syncPracticeChange} from '@/server/models/practice';
import {
	createSolve,
	deleteSolve,
	getBasicSolve,
	getOwnedSolve,
	getSmartSolveHistory,
	getSolveByShareCode,
	getUsualSolveMethod,
	miniSolveSelect,
	setSolveMethod,
	shareSolve,
	updateSolve,
} from '@/server/models/solve';
import {
	appendSolveGyro,
	getSolveGyro,
	saveSolveGyro,
	smartGyroInput,
} from '@/server/models/solve_gyro';
import {createSolveView} from '@/server/models/solve_view';
import {updateUserAccountWithParams} from '@/server/models/user_account';
import {allowView} from '@/server/services/rate_limit';
import {protectedProcedure, publicProcedure, router} from '@/server/trpc/trpc';
import {serializeSolveTimestamps} from '@/server/util/serialize';
import {
	getOwnedSolveAnalysis,
	getSharedSolveAnalysis,
	getSmartAverages,
	prepareSmartSolve,
} from '@/server/util/solve/solve_method';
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
	match_id: z.string().min(1).nullish(),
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
			? prisma.gameSession.count({
					where: {id: refs.game_session_id, user_id: userId, match_id: null},
				})
			: 1,
		refs.smart_device_id
			? prisma.smartDevice.count({where: {id: refs.smart_device_id, user_id: userId}})
			: 1,
	]);

	if (!sessions || !gameSessions || !smartDevices) {
		throw new TRPCError({code: 'NOT_FOUND'});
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

	create: protectedProcedure
		.input(
			solveInputSchema.extend({
				round: z.int().nonnegative().optional(),
				smart_timing_source: z.enum(SmartTimingSource).nullish(),
				smart_gyro: smartGyroInput,
			}),
		)
		.mutation(async ({ctx, input: {round, smart_gyro: gyro, ...input}}) => {
			const {user} = ctx;
			const receivedAt = Date.now();
			const refreshLastSolveAt =
				!user.last_solve_at ||
				receivedAt - user.last_solve_at.getTime() > LAST_SOLVE_AT_REFRESH_MS;
			await assertSolveRefsOwned(
				ctx.prisma,
				user.id,
				input.match_id ? {smart_device_id: input.smart_device_id} : input,
			);

			const solve = {...input, match_participant_id: null, bulk: false};
			if (input.match_id) {
				if (round === undefined) {
					throw new TRPCError({
						code: 'BAD_REQUEST',
						message: 'Refresh the match to load the current round.',
					});
				}
				const saved = await writeMatchSolve(input.match_id, user.id, {
					kind: 'create',
					solve: prepareSmartSolve(solve).solve,
					round,
					receivedAt,
					refreshLastSolveAt,
				});
				await saveSolveGyro(ctx.prisma, saved, gyro);
				return serializeSolveTimestamps(saved);
			}

			const [createdSolve] = await Promise.all([
				createSolve(user.id, solve),
				refreshLastSolveAt &&
					updateUserAccountWithParams(user.id, {
						last_solve_at: new Date(),
					}),
			]);

			await saveSolveGyro(ctx.prisma, createdSolve, gyro);
			return serializeSolveTimestamps(createdSolve);
		}),

	applyMatchPenalty: protectedProcedure
		.input(
			z.object({
				matchId: z.string().min(1),
				solveId: z.string().min(1),
				penalty: z.enum(['dnf', 'plus_two']),
			}),
		)
		.mutation(async ({ctx, input}) => {
			await writeMatchSolve(input.matchId, ctx.user.id, {
				kind: 'penalty',
				solveId: input.solveId,
				penalty: input.penalty,
			});
		}),

	get: protectedProcedure.input(z.object({id: z.string()})).query(async ({ctx, input}) => {
		const solve = await getOwnedSolve(input.id, ctx.user.id);
		if (!solve) {
			throw new TRPCError({code: 'NOT_FOUND'});
		}

		return {
			...serializeSolveTimestamps(solve),
			...getOwnedSolveAnalysis(solve, await getUsualSolveMethod(solve)),
		};
	}),

	smartAverages: protectedProcedure
		.input(z.object({id: z.string()}))
		.query(async ({ctx, input}) => {
			const {solves, usual} = await getSmartSolveHistory(input.id, ctx.user.id);
			return getSmartAverages(solves, usual);
		}),

	setMethod: protectedProcedure
		.input(z.object({id: z.string(), method: z.enum(SolveMethod)}))
		.mutation(async ({ctx, input}) => {
			if (!(await setSolveMethod(input.id, ctx.user.id, input.method))) {
				throw new TRPCError({code: 'NOT_FOUND'});
			}
		}),

	gyro: protectedProcedure
		.input(z.object({id: z.string()}))
		.query(({ctx, input}) => getSolveGyro(input.id, ctx.user.id)),

	appendGyro: protectedProcedure
		.input(z.object({id: z.string(), tail: z.string().max(1024)}))
		.mutation(({ctx, input}) => appendSolveGyro(input.id, ctx.user.id, input.tail)),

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
				analysis: getSharedSolveAnalysis(solve, await getUsualSolveMethod(solve)),
			};
		}),

	update: protectedProcedure
		.input(
			z.object({
				id: z.string(),
				input: solveInputSchema.omit({scramble: true}),
			}),
		)
		.mutation(async ({ctx, input}) => {
			const solve = await getBasicSolve(input.id, ctx.user.id);
			if (!solve) {
				throw new TRPCError({code: 'NOT_FOUND'});
			}

			if (solve.match_id != null || solve.match_participant_id != null) {
				throw new TRPCError({
					code: 'BAD_REQUEST',
					message: 'Match results cannot be edited',
				});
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
