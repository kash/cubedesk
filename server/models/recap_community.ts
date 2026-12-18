import type {RecapCommunity} from '@/types/recap';
import {Prisma} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {createRedisKey, getOrSetCachedJson, RedisNamespace} from '@/server/services/redis';

const CACHE_SECONDS = 6 * 60 * 60;
const MAX_POINTS = 1000;
const MIN_CUBERS = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

interface CommunityYear {
	cubers: number;
	totalSolves: number;
	solves: number[];
	days: number[];
}

interface CuberRow {
	solves: bigint;
	days: bigint;
}

function sample(sorted: number[]) {
	if (sorted.length <= MAX_POINTS) {
		return sorted;
	}
	return Array.from(
		{length: MAX_POINTS},
		(_, index) => sorted[Math.floor(((index + 0.5) * sorted.length) / MAX_POINTS)],
	);
}

async function loadCommunityYear(year: number): Promise<CommunityYear> {
	const start = Date.UTC(year, 0, 1);
	const end = Date.UTC(year + 1, 0, 1);
	const rows = await getPrisma().$queryRaw<CuberRow[]>(Prisma.sql`
		SELECT COUNT(*) AS solves, COUNT(DISTINCT started_at / ${DAY_MS}) AS days
		FROM solve
		WHERE created_at >= ${new Date(start)}
			AND created_at < ${new Date(end)}
			AND started_at >= ${start}
			AND started_at < ${end}
			AND from_timer = true
		GROUP BY user_id`);

	const solves = rows.map((row) => Number(row.solves)).sort((a, b) => a - b);
	const days = rows.map((row) => Number(row.days)).sort((a, b) => a - b);

	return {
		cubers: rows.length,
		totalSolves: solves.reduce((sum, count) => sum + count, 0),
		solves: sample(solves),
		days: sample(days),
	};
}

function getShareBelow(sorted: number[], value: number) {
	let below = 0;
	while (below < sorted.length && sorted[below] < value) {
		below++;
	}
	return Math.round((below / sorted.length) * 100);
}

export async function getRecapCommunity(
	year: number,
	solveCount: number,
	daysPracticed: number,
): Promise<RecapCommunity | null> {
	const community = await getOrSetCachedJson(
		createRedisKey(RedisNamespace.RECAP_COMMUNITY, String(year)),
		CACHE_SECONDS,
		() => loadCommunityYear(year),
	);
	if (community.cubers < MIN_CUBERS) {
		return null;
	}

	return {
		cubers: community.cubers,
		totalSolves: community.totalSolves,
		solvesAhead: getShareBelow(community.solves, solveCount),
		daysAhead: getShareBelow(community.days, daysPracticed),
	};
}
