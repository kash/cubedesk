import {getPrisma} from '@/server/database';
import {notifyAdminsOfReport} from '@/server/models/notification';
import {getReportSummaries} from '@/server/models/report';
import {getUserById} from '@/server/models/user_account';
import {reportError} from '@/server/services/errors';
import {adminProcedure, protectedProcedure, router} from '@/server/trpc/trpc';
import {TRPCError} from '@trpc/server';
import {z} from 'zod';

export function resolveReportsOfUserId(userId: string) {
	return getPrisma().report.updateMany({
		where: {
			reported_user_id: userId,
		},
		data: {
			resolved_at: new Date(),
		},
	});
}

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
			})
		)
		.mutation(async ({ctx, input}) => {
			const user = await getUserById(input.userId);

			if (!user) {
				throw new TRPCError({code: 'NOT_FOUND', message: 'User not found'});
			}

			if (user.id === ctx.user.id) {
				throw new TRPCError({code: 'FORBIDDEN', message: 'You cannot report yourself'});
			}

			const report = await ctx.prisma.report.create({
				data: {
					reason: input.reason,
					reported_user_id: user.id,
					created_by_id: ctx.user.id,
				},
			});

			await notifyAdminsOfReport(user).catch((error) =>
				reportError('Could not notify admins of user report', error),
			);

			return {id: report.id};
		}),

	resolve: adminProcedure
		.input(
			z.object({
				userId: z.string(),
			})
		)
		.mutation(async ({input}) => {
			const res = await resolveReportsOfUserId(input.userId);
			return res.count;
		}),
});
