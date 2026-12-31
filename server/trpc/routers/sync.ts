import {miniSolveSelect} from '@/server/models/solve';
import {getSyncRev} from '@/server/models/sync';
import {protectedProcedure, router} from '@/server/trpc/trpc';
import {serializeSolveTimestamps} from '@/server/util/serialize';
import {z} from 'zod';

export const syncRouter = router({
	// The revision a full download corresponds to. Must be read before the download starts, so that changes made
	// while it runs are fetched again by the next `changes` call rather than missed.
	rev: protectedProcedure.query(({ctx}) => getSyncRev(ctx.user.id)),

	// The solves and sessions that changed after revision `since`, and the IDs of those deleted after it. The solves
	// of a deleted session are not listed. The counts let the client check that its copy matches after applying this.
	changes: protectedProcedure
		.input(
			z.object({
				since: z.number().int().nonnegative(),
			}),
		)
		.query(async ({ctx, input}) => {
			const userId = ctx.user.id;
			const changed = {user_id: userId, rev: {gt: input.since}};

			// One snapshot, so the counts describe exactly the state the changes lead to
			const {user, solves, sessions, tombstones, solveCount, sessionCount} =
				await ctx.prisma.$transaction(
					async (tx) => {
						await tx.$executeRaw`SET LOCAL statement_timeout = '25s'`;
						const user = await tx.userAccount.findUniqueOrThrow({
							where: {id: userId},
							select: {sync_rev: true},
						});
						const solves = await tx.solve.findMany({
							where: {...changed, game_session_id: null},
							select: miniSolveSelect,
						});
						const sessions = await tx.session.findMany({where: changed});
						const tombstones = await tx.syncTombstone.findMany({
							where: changed,
							select: {kind: true, record_id: true},
						});
						const solveCount = await tx.solve.count({
							where: {user_id: userId, game_session_id: null},
						});
						const sessionCount = await tx.session.count({where: {user_id: userId}});
						return {user, solves, sessions, tombstones, solveCount, sessionCount};
					},
					{isolationLevel: 'RepeatableRead', timeout: 30_000},
				);

			const deletedIds = (kind: string) =>
				tombstones.filter((tombstone) => tombstone.kind === kind).map((t) => t.record_id);

			return {
				rev: user.sync_rev,
				solves: solves.map(serializeSolveTimestamps),
				sessions,
				deletedSolveIds: deletedIds('solve'),
				deletedSessionIds: deletedIds('session'),
				solveCount,
				sessionCount,
			};
		}),
});
