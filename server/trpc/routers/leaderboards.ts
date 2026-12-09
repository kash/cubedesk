import type {Prisma} from '@/generated/prisma/client';
import {
	deleteTopAverage,
	deleteTopAverageById,
	deleteTopSolve,
	deleteTopSolveById,
	submitTopAverage,
	submitTopSolve,
} from '@/server/models/top_solve';
import {createRedisKey, getOrSetCachedJson, RedisNamespace} from '@/server/services/redis';
import {protectedProcedure, publicProcedure, router} from '@/server/trpc/trpc';
import {getPaginatedResponse} from '@/server/util/pagination/paginated_response';
import {serializeSolveTimestamps} from '@/server/util/serialize';
import {EloRatingWithUser, eloRatingWithUserInclude} from '@/types/elo';
import {publicUserSelect} from '@/types/user';
import {TRPCError} from '@trpc/server';
import {z} from 'zod';

const PAGE_SIZE = 50;
const CACHE_SECONDS = 60;

const leaderboardSolveSelect = {
	id: true,
	user_id: true,
	time: true,
	raw_time: true,
	event_type: true,
	scramble: true,
	dnf: true,
	plus_two: true,
	started_at: true,
	ended_at: true,
	created_at: true,
	is_smart_cube: true,
	share_code: true,
} satisfies Prisma.SolveSelect;

const topSolveInclude = {
	solve: {select: leaderboardSolveSelect},
	user: {
		select: publicUserSelect,
	},
} satisfies Prisma.TopSolveInclude;

const topAverageInclude = {
	solve_1: {select: leaderboardSolveSelect},
	solve_2: {select: leaderboardSolveSelect},
	solve_3: {select: leaderboardSolveSelect},
	solve_4: {select: leaderboardSolveSelect},
	solve_5: {select: leaderboardSolveSelect},
	user: {
		select: publicUserSelect,
	},
} satisfies Prisma.TopAverageInclude;

function notBannedWhere() {
	return {
		user: {
			banned_forever: false,
		},
		OR: [
			{
				user: {
					banned_until: null,
				},
			},
			{
				user: {
					banned_until: {
						lt: new Date(),
					},
				},
			},
		],
	};
}

const publishableSolveSelect = {
	id: true,
	user_id: true,
	time: true,
	event_type: true,
} satisfies Prisma.SolveSelect;

const leaderboardsInputSchema = z.object({
	eventType: z.string(),
	page: z.number().int().min(0),
});

function leaderboardCacheKey(
	board: 'top_solves' | 'top_averages',
	input: z.infer<typeof leaderboardsInputSchema>,
) {
	return createRedisKey(RedisNamespace.LEADERBOARDS, `${board}:${input.eventType}:${input.page}`);
}

export const leaderboardsRouter = router({
	topSolves: protectedProcedure.input(leaderboardsInputSchema).query(({ctx, input}) =>
		getOrSetCachedJson(leaderboardCacheKey('top_solves', input), CACHE_SECONDS, async () => {
			const topSolves = await ctx.prisma.topSolve.findMany({
				where: {
					event_type: input.eventType,
					...notBannedWhere(),
				},
				orderBy: {
					time: 'asc',
				},
				include: topSolveInclude,
				skip: input.page * PAGE_SIZE,
				take: PAGE_SIZE,
			});

			return topSolves.map((topSolve) => ({
				...topSolve,
				solve: serializeSolveTimestamps(topSolve.solve),
			}));
		}),
	),

	topAverages: protectedProcedure.input(leaderboardsInputSchema).query(({ctx, input}) =>
		getOrSetCachedJson(leaderboardCacheKey('top_averages', input), CACHE_SECONDS, async () => {
			const topAverages = await ctx.prisma.topAverage.findMany({
				where: {
					event_type: input.eventType,
					...notBannedWhere(),
				},
				orderBy: {
					time: 'asc',
				},
				include: topAverageInclude,
				skip: input.page * PAGE_SIZE,
				take: PAGE_SIZE,
			});

			return topAverages.map((topAverage) => ({
				...topAverage,
				solve_1: serializeSolveTimestamps(topAverage.solve_1),
				solve_2: serializeSolveTimestamps(topAverage.solve_2),
				solve_3: serializeSolveTimestamps(topAverage.solve_3),
				solve_4: serializeSolveTimestamps(topAverage.solve_4),
				solve_5: serializeSolveTimestamps(topAverage.solve_5),
			}));
		}),
	),

	publishTopSolve: protectedProcedure
		.input(
			z.object({
				solveId: z.string(),
			}),
		)
		.mutation(async ({ctx, input}) => {
			const {user} = ctx;

			const solve = await ctx.prisma.solve.findUnique({
				where: {id: input.solveId},
				select: publishableSolveSelect,
			});
			if (!solve || solve.user_id !== user.id) {
				throw new TRPCError({code: 'BAD_REQUEST', message: 'Invalid solve'});
			}

			await deleteTopSolve(solve.event_type, user);
			return submitTopSolve(user, solve);
		}),

	publishTopAverages: protectedProcedure
		.input(
			z.object({
				solveIds: z.array(z.string()).length(5, 'Invalid solve IDs'),
			}),
		)
		.mutation(async ({ctx, input}) => {
			const {user} = ctx;

			const found = await ctx.prisma.solve.findMany({
				where: {id: {in: input.solveIds}, user_id: user.id},
				select: publishableSolveSelect,
			});
			const byId = new Map(found.map((solve) => [solve.id, solve]));
			const validSolves = input.solveIds.flatMap((id) => {
				const solve = byId.get(id);
				return solve ? [solve] : [];
			});
			if (validSolves.length !== input.solveIds.length) {
				throw new TRPCError({code: 'BAD_REQUEST', message: 'Invalid solve IDs'});
			}

			await deleteTopAverage(validSolves[0].event_type, user);
			return submitTopAverage(user, validSolves);
		}),

	deleteTopSolve: protectedProcedure
		.input(
			z.object({
				id: z.string(),
			}),
		)
		.mutation(async ({ctx, input}) => {
			const topSolve = await ctx.prisma.topSolve.findUnique({
				where: {
					id: input.id,
				},
			});

			if (!topSolve || (topSolve.user_id !== ctx.user.id && !ctx.user.admin)) {
				throw new TRPCError({code: 'NOT_FOUND'});
			}

			return deleteTopSolveById(input.id);
		}),

	deleteTopAverage: protectedProcedure
		.input(
			z.object({
				id: z.string(),
			}),
		)
		.mutation(async ({ctx, input}) => {
			const topAverage = await ctx.prisma.topAverage.findUnique({
				where: {
					id: input.id,
				},
			});

			if (!topAverage || (topAverage.user_id !== ctx.user.id && !ctx.user.admin)) {
				throw new TRPCError({code: 'NOT_FOUND'});
			}

			return deleteTopAverageById(input.id);
		}),

	elo: publicProcedure
		.input(
			z.object({
				page: z.number().int().min(0).default(0),
				pageSize: z.number().int().min(1).max(100).default(25),
				searchQuery: z.string().max(250).default(''),
			}),
		)
		.query(({input}) =>
			getOrSetCachedJson(
				createRedisKey(RedisNamespace.LEADERBOARDS, `elo:${input.page}:${input.pageSize}`),
				CACHE_SECONDS,
				() =>
					getPaginatedResponse<EloRatingWithUser>({
						tableName: 'eloRating',
						paginationArgs: input,
						prismaPayload: {
							where: notBannedWhere(),
							orderBy: [{elo_333_rating: 'desc'}, {id: 'asc'}],
							include: eloRatingWithUserInclude,
						},
					}),
			),
		),
});
