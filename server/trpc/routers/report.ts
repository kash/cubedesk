import {createReport, getReportSummaries, resolveReportsOfUserId} from '@/server/models/report';
import {adminProcedure, protectedProcedure, router} from '@/server/trpc/trpc';
import {TRPCError} from '@trpc/server';
import {z} from 'zod';

export const reportRouter = router({
	list: adminProcedure
		.input(
			z.object({
				page: z.number().int().min(0).default(0),
				pageSize: z.number().int().min(1).max(100).default(10),
			}),
		)
		.query(({input}) => getReportSummaries(input.page, input.pageSize)),

	reportProfile: protectedProcedure
		.input(
			z.object({
				userId: z.string(),
				reason: z.string().trim().min(1).max(1000),
				matchId: z.string().min(1).max(100).optional(),
			}),
		)
		.mutation(async ({ctx, input}) => {
			if (input.userId === ctx.user.id) {
				throw new TRPCError({code: 'FORBIDDEN', message: 'You cannot report yourself'});
			}

			const report = await createReport(
				input.userId,
				ctx.user.id,
				input.reason,
				input.matchId,
			);
			if (!report) {
				throw new TRPCError({code: 'NOT_FOUND', message: 'User not found'});
			}

			return report;
		}),

	resolve: adminProcedure
		.input(
			z.object({
				userId: z.string(),
				reportId: z.string().min(1).optional(),
			}),
		)
		.mutation(async ({ctx, input}) => {
			const res = await ctx.prisma.$transaction((tx) =>
				resolveReportsOfUserId(tx, input.userId, input.reportId),
			);
			return res.count;
		}),
});
