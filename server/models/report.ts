import type {Prisma, UserAccount} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {notifyAdminsOfReport} from '@/server/models/notification';
import {reportError} from '@/server/services/errors';
import {PaginationOutput} from '@/types/pagination';
import {reportSelect, ReportSummary} from '@/types/report';
import {publicUserSelect} from '@/types/user';

const REPORTER_THRESHOLD = 3;

async function lockReportedUser(tx: Prisma.TransactionClient, userId: string) {
	const [user] = await tx.$queryRaw<Pick<UserAccount, 'id' | 'username'>[]>`
		SELECT id, username FROM user_account WHERE id = ${userId} FOR NO KEY UPDATE
	`;
	return user;
}

export async function createReport(userId: string, reporterId: string, reason: string) {
	const result = await getPrisma().$transaction(async (tx) => {
		const user = await lockReportedUser(tx, userId);
		if (!user) return null;

		const reporters = await tx.report.groupBy({
			by: ['created_by_id'],
			where: {reported_user_id: userId, resolved_at: null},
			orderBy: {created_by_id: 'asc'},
			take: REPORTER_THRESHOLD,
		});
		const shouldNotify =
			reporters.length === REPORTER_THRESHOLD - 1 &&
			!reporters.some((reporter) => reporter.created_by_id === reporterId);

		const report = await tx.report.create({
			data: {reported_user_id: userId, created_by_id: reporterId, reason},
			select: {id: true},
		});
		return {report, user, shouldNotify};
	});

	if (!result) return null;
	if (result.shouldNotify) {
		await notifyAdminsOfReport(result.user, REPORTER_THRESHOLD).catch((error) =>
			reportError('Could not notify admins of user report', error),
		);
	}
	return result.report;
}

export function resolveReportsOfUserId(userId: string) {
	return getPrisma().$transaction(async (tx) => {
		await lockReportedUser(tx, userId);
		return tx.report.updateMany({
			where: {reported_user_id: userId, resolved_at: null},
			data: {resolved_at: new Date()},
		});
	});
}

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
