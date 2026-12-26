import type {Prisma} from '@/generated/prisma/client';
import type {Serialized} from '@/types/serialized';
import {
	deleteTopAverage,
	deleteTopAverageById,
	deleteTopSolve,
	deleteTopSolveById,
	submitTopAverage,
	submitTopSolve,
	topAverageSelect,
	topSolveSelect,
} from '@/server/models/top_solve';
import {getLeaderboardGeneration} from '@/server/resources/public_deletion';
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

async function cachedLeaderboard<T>(board: string, load: () => Promise<T>): Promise<Serialized<T>> {
	const generation = await getLeaderboardGeneration();
	if (!generation) return JSON.parse(JSON.stringify(await load()));
	const key = createRedisKey(RedisNamespace.LEADERBOARDS, `${generation}:${board}`);
	return getOrSetCachedJson(key, CACHE_SECONDS, load);
}

export const leaderboardsRouter = router({
	topSolves: protectedProcedure.input(leaderboardsInputSchema).query(({ctx, input}) =>
		cachedLeaderboard(`top_solves:${input.eventType}:${input.page}`, async () => {
			const topSolves = await ctx.prisma.topSolve.findMany({
				where: {
					event_type: input.eventType,
					...notBannedWhere(),
				},
				orderBy: {
					time: 'asc',
				},
				select: {...topSolveSelect, user: {select: publicUserSelect}},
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
		cachedLeaderboard(`top_averages:${input.eventType}:${input.page}`, async () => {
			const topAverages = await ctx.prisma.topAverage.findMany({
				where: {
					event_type: input.eventType,
					...notBannedWhere(),
				},
				orderBy: {
					time: 'asc',
				},
				select: {...topAverageSelect, user: {select: publicUserSelect}},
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
			cachedLeaderboard(`elo:${input.page}:${input.pageSize}`, () =>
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
