import type {PrismaClient} from '@/generated/prisma/client';
import {protectedProcedure, router} from '@/server/trpc/trpc';
import {generateUUID} from '@/shared/code';
import {customTrainerInclude} from '@/types/trainer';
import {TRPCError} from '@trpc/server';
import {z} from 'zod';

const customTrainerInputSchema = z.object({
	solution: z.string(),
	colors: z.string().nullish(),
	event_type: z.string(),
	group_name: z.string().nullish(),
	scrambles: z.string().nullish(),
	alt_solutions: z.string().nullish(),
	// three_d is a non-nullable column, so null is not accepted here
	three_d: z.boolean().optional(),
	name: z.string(),
	description: z.string().nullish(),
});

async function getOwnedCustomTrainerById(prisma: PrismaClient, userId: string, id: string) {
	const trainer = await prisma.customTrainer.findUnique({
		where: {
			id,
		},
	});

	if (!trainer) {
		throw new TRPCError({code: 'NOT_FOUND'});
	}

	if (trainer.user_id !== userId) {
		throw new TRPCError({code: 'FORBIDDEN'});
	}

	return trainer;
}

export const customTrainerRouter = router({
	list: protectedProcedure.query(({ctx}) =>
		ctx.prisma.customTrainer.findMany({
			where: {
				user_id: ctx.user.id,
			},
			include: customTrainerInclude,
		}),
	),

	get: protectedProcedure
		.input(
			z.object({
				id: z.string(),
			}),
		)
		.query(async ({ctx, input}) => {
			const customTrainer = await ctx.prisma.customTrainer.findUnique({
				where: {
					id: input.id,
				},
				include: customTrainerInclude,
			});

			if (!customTrainer || customTrainer.user_id !== ctx.user.id) {
				throw new TRPCError({code: 'FORBIDDEN'});
			}

			return customTrainer;
		}),

	create: protectedProcedure.input(customTrainerInputSchema).mutation(async ({ctx, input}) => {
		const id = generateUUID();

		const newTrainer = await ctx.prisma.customTrainer.create({
			data: {
				...input,
				id,
				private: true,
				downloaded: false,
				key: id,
				user_id: ctx.user.id,
			},
		});

		return ctx.prisma.customTrainer.findUnique({
			where: {
				id: newTrainer.id,
			},
		});
	}),

	update: protectedProcedure
		.input(
			z.object({
				id: z.string(),
				data: customTrainerInputSchema,
			}),
		)
		.mutation(async ({ctx, input}) => {
			await getOwnedCustomTrainerById(ctx.prisma, ctx.user.id, input.id);

			return ctx.prisma.customTrainer.update({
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
			await getOwnedCustomTrainerById(ctx.prisma, ctx.user.id, input.id);

			return ctx.prisma.customTrainer.delete({
				where: {
					id: input.id,
				},
			});
		}),
});
