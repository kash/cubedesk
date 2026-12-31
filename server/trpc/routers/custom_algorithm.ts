import type {PrismaClient} from '@/generated/prisma/client';
import {protectedProcedure, router} from '@/server/trpc/trpc';
import {generateUUID} from '@/shared/code';
import {customAlgorithmInclude} from '@/types/algorithms';
import {EVENT_TYPES} from '@/util/cubes/event_types';
import {TRPCError} from '@trpc/server';
import {z} from 'zod';

const customAlgorithmInputSchema = z.object({
	solution: z.string().trim().min(1).max(10000),
	colors: z.string().max(10000).nullish(),
	event_type: z
		.string()
		.refine((value) => Object.hasOwn(EVENT_TYPES, value), 'Unknown event type'),
	group_name: z.string().max(250).nullish(),
	scrambles: z.string().max(100000).nullish(),
	alt_solutions: z.string().max(100000).nullish(),
	// three_d is a non-nullable column, so null is not accepted here
	three_d: z.boolean().optional(),
	name: z.string().trim().min(1).max(250),
	description: z.string().max(300).nullish(),
});

async function getOwnedCustomAlgorithmById(prisma: PrismaClient, userId: string, id: string) {
	const algorithm = await prisma.customAlgorithm.findUnique({
		where: {
			id,
		},
	});

	if (!algorithm) {
		throw new TRPCError({code: 'NOT_FOUND'});
	}

	if (algorithm.user_id !== userId) {
		throw new TRPCError({code: 'FORBIDDEN'});
	}

	return algorithm;
}

export const customAlgorithmRouter = router({
	list: protectedProcedure.query(({ctx}) =>
		ctx.prisma.customAlgorithm.findMany({
			where: {
				user_id: ctx.user.id,
			},
			include: customAlgorithmInclude,
		}),
	),

	get: protectedProcedure
		.input(
			z.object({
				id: z.string(),
			}),
		)
		.query(async ({ctx, input}) => {
			const customAlgorithm = await ctx.prisma.customAlgorithm.findUnique({
				where: {
					id: input.id,
				},
				include: customAlgorithmInclude,
			});

			if (!customAlgorithm || customAlgorithm.user_id !== ctx.user.id) {
				throw new TRPCError({code: 'FORBIDDEN'});
			}

			return customAlgorithm;
		}),

	create: protectedProcedure.input(customAlgorithmInputSchema).mutation(async ({ctx, input}) => {
		const id = generateUUID();

		const newAlgorithm = await ctx.prisma.customAlgorithm.create({
			data: {
				...input,
				id,
				private: true,
				downloaded: false,
				key: id,
				user_id: ctx.user.id,
			},
		});

		return ctx.prisma.customAlgorithm.findUnique({
			where: {
				id: newAlgorithm.id,
			},
		});
	}),

	update: protectedProcedure
		.input(
			z.object({
				id: z.string(),
				data: customAlgorithmInputSchema,
			}),
		)
		.mutation(async ({ctx, input}) => {
			await getOwnedCustomAlgorithmById(ctx.prisma, ctx.user.id, input.id);

			return ctx.prisma.customAlgorithm.update({
				where: {
					id: input.id,
				},
				data: {
					...input.data,
				},
			});
		}),

	delete: protectedProcedure
		.input(
			z.object({
				id: z.string(),
			}),
		)
		.mutation(async ({ctx, input}) => {
			await getOwnedCustomAlgorithmById(ctx.prisma, ctx.user.id, input.id);

			return ctx.prisma.customAlgorithm.delete({
				where: {
					id: input.id,
				},
			});
		}),
});
