import type {Recap, RecapCommunity, SharedRecap} from '@/types/recap';
import type {RecapMatchStats} from '@/types/stats';
import {getRecapCommunity} from '@/server/models/recap_community';
import {
	getRecapMatchStats,
	getRecapShare,
	getRecapShareByCode,
	saveRecapShare,
} from '@/server/models/recap_share';
import {protectedProcedure, publicProcedure, router} from '@/server/trpc/trpc';
import {TRPCError} from '@trpc/server';
import {z} from 'zod';

const count = z.number().int().min(0).max(100_000_000);
const seconds = z.number().min(0).max(1_000_000_000);
const timestamp = z.number().int().min(0).max(10_000_000_000_000);
const year = z.number().int().min(1990).max(2200);

const recapSchema = z.object({
	year,
	start: timestamp,
	end: timestamp,
	solveCount: count.min(1),
	totalTime: seconds,
	daysPracticed: count.min(1).max(366),
	daysElapsed: count.min(1).max(366),
	longestStreak: count.max(366),
	busiestDay: z.object({date: timestamp, count}).nullable(),
	days: z.array(count).min(365).max(366),
	months: z.array(count).length(12),
	weekdays: z.array(count).length(7),
	hours: z.array(count).length(24),
	dnfCount: count,
	plusTwoCount: count,
	pbCount: count,
	events: z
		.array(
			z.object({
				eventType: z.string().min(1).max(100),
				solveCount: count,
				best: z
					.object({
						time: seconds,
						scramble: z.string().max(2000).nullable(),
						started_at: timestamp.nullable(),
					})
					.nullable(),
				pbCount: count,
				sampleSize: count,
				startAvg: seconds.nullable(),
				endAvg: seconds.nullable(),
			}),
		)
		.min(1)
		.max(200),
});

interface StoredRecap {
	recap: Recap;
	matches: RecapMatchStats | null;
	community?: RecapCommunity | null;
}

export const recapRouter = router({
	community: protectedProcedure
		.input(z.object({year, solveCount: count, daysPracticed: count.max(366)}))
		.query(({input}): Promise<RecapCommunity | null> =>
			getRecapCommunity(input.year, input.solveCount, input.daysPracticed),
		),

	getShare: protectedProcedure
		.input(z.object({year}))
		.query(async ({ctx, input}): Promise<string | null> => {
			const share = await getRecapShare(ctx.user.id, input.year);
			return share?.code ?? null;
		}),

	share: protectedProcedure
		.input(z.object({recap: recapSchema}))
		.mutation(async ({ctx, input}): Promise<string> => {
			const {recap} = input;
			const [matches, community] = await Promise.all([
				getRecapMatchStats(ctx.user.id, recap.start, recap.end),
				getRecapCommunity(recap.year, recap.solveCount, recap.daysPracticed),
			]);
			const stored: StoredRecap = {
				recap,
				matches: matches.matches_played ? {...matches, rival: null} : null,
				community,
			};
			const share = await saveRecapShare(ctx.user.id, recap.year, JSON.stringify(stored));
			return share.code;
		}),

	getByCode: publicProcedure
		.input(z.object({code: z.string().min(1).max(32)}))
		.query(async ({input}): Promise<SharedRecap> => {
			const share = await getRecapShareByCode(input.code);
			if (!share || share.user.banned_forever) {
				throw new TRPCError({code: 'NOT_FOUND'});
			}

			const stored = JSON.parse(share.data) as StoredRecap;
			return {
				code: share.code,
				username: share.user.username,
				avatarPath: share.user.profile?.pfp_image?.storage_path ?? null,
				recap: stored.recap,
				matches: stored.matches,
				community: stored.community ?? null,
			};
		}),
});
