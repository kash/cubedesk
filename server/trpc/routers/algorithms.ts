import type {PrismaClient} from '@/generated/prisma/client';
import {fetchAlgorithms} from '@/server/models/algorithms/fetch';
import {syncAlgorithmProgress} from '@/server/models/algorithms/progress';
import {protectedProcedure, publicProcedure, router} from '@/server/trpc/trpc';
import {getPopularSolutions} from '@/shared/algorithms/popular-solutions';
import {
	ALGORITHM_LEARNING_STATES,
	MAX_ALGORITHM_SOLUTION_LENGTH,
	MAX_ALGORITHM_SOLUTIONS_PER_CASE,
	normalizeAlgorithmSolution,
} from '@/shared/algorithms/progress';
import {TRPCError} from '@trpc/server';
import {z} from 'zod';

const cubeKeySchema = z.string().min(1).max(100);

const algorithmOverrideInputSchema = z.object({
	rotate: z.number().int().nullish(),
	solution: z.string().max(10000).nullish(),
	cube_key: z.string().max(100).nullish(),
	name: z.string().max(250).nullish(),
	scrambles: z.string().max(100000).nullish(),
});

function getAlgorithmFavorite(prisma: PrismaClient, userId: string, cubeKey: string) {
	return prisma.algorithmFavorite.findFirst({
		where: {
			user_id: userId,
			cube_key: cubeKey,
		},
	});
}

async function getAlgorithmOverride(prisma: PrismaClient, userId: string, algoKey: string) {
	const res = await prisma.algorithmOverride.findMany({
		where: {
			user_id: userId,
			cube_key: algoKey,
		},
	});

	if (!res || !res.length) {
		return null;
	}

	return res[0];
}

const catalog = publicProcedure.query(async () =>
	(await fetchAlgorithms()).map((algorithm) => ({
		...algorithm,
		popular_solutions: getPopularSolutions(algorithm),
	})),
);

const procedures = {
	syncProgress: protectedProcedure.mutation(({ctx}) =>
		syncAlgorithmProgress(ctx.prisma, ctx.user.id, ctx.user.sync_rev),
	),

	listFavorites: protectedProcedure.query(({ctx}) =>
		ctx.prisma.algorithmFavorite.findMany({
			where: {
				user_id: ctx.user.id,
			},
		})
	),

	createFavorite: protectedProcedure
		.input(
			z.object({
				cubeKey: cubeKeySchema,
			})
		)
		.mutation(async ({ctx, input}) => {
			const algorithmFavorite = await getAlgorithmFavorite(ctx.prisma, ctx.user.id, input.cubeKey);
			if (algorithmFavorite) {
				throw new TRPCError({code: 'FORBIDDEN', message: 'This algorithm has already been favorited'});
			}

			return ctx.prisma.algorithmFavorite.create({
				data: {
					cube_key: input.cubeKey,
					user_id: ctx.user.id,
				},
			});
		}),

	deleteFavorite: protectedProcedure
		.input(
			z.object({
				cubeKey: cubeKeySchema,
			})
		)
		.mutation(async ({ctx, input}) => {
			const algorithmFavorite = await getAlgorithmFavorite(ctx.prisma, ctx.user.id, input.cubeKey);
			if (!algorithmFavorite || algorithmFavorite.user_id !== ctx.user.id) {
				throw new TRPCError({code: 'FORBIDDEN'});
			}

			return ctx.prisma.algorithmFavorite.deleteMany({
				where: {
					user_id: ctx.user.id,
					cube_key: input.cubeKey,
				},
			});
		}),

	listAlgorithmOverrides: protectedProcedure.query(({ctx}) =>
		ctx.prisma.algorithmOverride.findMany({
			where: {
				user_id: ctx.user.id,
			},
		})
	),

	updateAlgorithmOverride: protectedProcedure
		.input(
			z.object({
				algoKey: cubeKeySchema,
				input: algorithmOverrideInputSchema,
			})
		)
		.mutation(async ({ctx, input}) => {
			const data = {
				...input.input,
				cube_key: input.algoKey,
			};

			let algorithmOverride = await getAlgorithmOverride(ctx.prisma, ctx.user.id, input.algoKey);

			if (!algorithmOverride) {
				algorithmOverride = await ctx.prisma.algorithmOverride.create({
					data: {
						...data,
						user_id: ctx.user.id,
					},
				});
			}

			return ctx.prisma.algorithmOverride.update({
				where: {
					id: algorithmOverride.id,
				},
				data,
			});
		}),

	deleteAlgorithmOverride: protectedProcedure
		.input(
			z.object({
				algoKey: cubeKeySchema,
			})
		)
		.mutation(async ({ctx, input}) => {
			const algorithmOverride = await getAlgorithmOverride(ctx.prisma, ctx.user.id, input.algoKey);
			if (!algorithmOverride || algorithmOverride.user_id !== ctx.user.id) {
				throw new TRPCError({code: 'FORBIDDEN'});
			}

			return ctx.prisma.algorithmOverride.delete({
				where: {
					id: algorithmOverride.id,
				},
			});
		}),

	listProgress: protectedProcedure.query(({ctx}) =>
		ctx.prisma.algorithmProgress.findMany({
			where: {
				user_id: ctx.user.id,
			},
			select: {
				cube_key: true,
				learning_state: true,
			},
		})
	),

	setLearningState: protectedProcedure
		.input(
			z.object({
				cubeKey: cubeKeySchema,
				state: z.enum(ALGORITHM_LEARNING_STATES),
			}),
		)
		.mutation(async ({ctx, input}) => {
			const where = {
				user_id: ctx.user.id,
				cube_key: input.cubeKey,
			};

			if (input.state === 'no_data') {
				await ctx.prisma.algorithmProgress.deleteMany({where});
				return null;
			}

			const manual = {learning_state: input.state, is_manual: true};

			return ctx.prisma.algorithmProgress.upsert({
				where: {
					user_id_cube_key: where,
				},
				create: {...where, ...manual},
				update: manual,
				select: {
					cube_key: true,
					learning_state: true,
				},
			});
		}),

	listSolutions: protectedProcedure.query(({ctx}) =>
		ctx.prisma.algorithmSolution.findMany({
			where: {
				user_id: ctx.user.id,
			},
			select: {
				id: true,
				cube_key: true,
				solution: true,
			},
			orderBy: {
				created_at: 'asc',
			},
		})
	),

	addSolution: protectedProcedure
		.input(
			z.object({
				cubeKey: cubeKeySchema,
				solution: z
					.string()
					.transform(normalizeAlgorithmSolution)
					.pipe(z.string().min(1).max(MAX_ALGORITHM_SOLUTION_LENGTH)),
			})
		)
		.mutation(async ({ctx, input}) => {
			const existing = await ctx.prisma.algorithmSolution.findMany({
				where: {
					user_id: ctx.user.id,
					cube_key: input.cubeKey,
				},
				select: {
					solution: true,
				},
			});

			if (existing.some((row) => row.solution === input.solution)) {
				throw new TRPCError({code: 'BAD_REQUEST', message: 'You already added this solution'});
			}

			if (existing.length >= MAX_ALGORITHM_SOLUTIONS_PER_CASE) {
				throw new TRPCError({
					code: 'BAD_REQUEST',
					message: `You can add up to ${MAX_ALGORITHM_SOLUTIONS_PER_CASE} solutions per case`,
				});
			}

			return ctx.prisma.algorithmSolution.create({
				data: {
					user_id: ctx.user.id,
					cube_key: input.cubeKey,
					solution: input.solution,
				},
				select: {
					id: true,
					cube_key: true,
					solution: true,
				},
			});
		}),

	deleteSolution: protectedProcedure
		.input(
			z.object({
				id: z.string(),
			})
		)
		.mutation(async ({ctx, input}) => {
			const result = await ctx.prisma.algorithmSolution.deleteMany({
				where: {
					id: input.id,
					user_id: ctx.user.id,
				},
			});

			if (!result.count) {
				throw new TRPCError({code: 'NOT_FOUND'});
			}

			return result;
		}),
};

export const legacyTrainerRouter = router({algorithms: catalog, ...procedures});
export const algorithmsRouter = router({catalog, ...procedures});
