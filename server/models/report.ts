import {getPrisma} from '@/server/database';
import {PaginationOutput} from '@/types/pagination';
import {reportSelect, ReportSummary} from '@/types/report';
import {publicUserSelect} from '@/types/user';

export function getReportSummaries(
	page: number,
	pageSize: number,
): Promise<PaginationOutput<ReportSummary>> {
	const unresolved = {resolved_at: null};
	const skip = page * pageSize;

	return getPrisma().$transaction(
		async (tx) => {
			const total = await tx.userAccount.count({
				where: {reports_for: {some: unresolved}},
			});
			if (skip >= total) return {items: [], total, hasMore: false};

			const groups = await tx.report.groupBy({
				by: ['reported_user_id'],
				where: unresolved,
				orderBy: [
					{_count: {id: 'desc'}},
					{_min: {created_at: 'asc'}},
					{reported_user_id: 'asc'},
				],
				skip,
				take: pageSize,
			});
			const users = await tx.userAccount.findMany({
				where: {id: {in: groups.map((group) => group.reported_user_id)}},
				select: {
					...publicUserSelect,
					reports_for: {
						where: unresolved,
						orderBy: [{created_at: 'asc'}, {id: 'asc'}],
						select: reportSelect,
					},
				},
			});

			const byId = new Map(users.map((user) => [user.id, user]));
			const items = groups.map(({reported_user_id}) => {
				const {reports_for: reports, ...user} = byId.get(reported_user_id)!;
				return {
					user,
					count: reports.length,
					first_report: reports[0].created_at,
					last_report: reports[reports.length - 1].created_at,
					reports,
				};
			});

			return {items, total, hasMore: skip + pageSize < total};
		},
		{isolationLevel: 'RepeatableRead'},
	);
}
