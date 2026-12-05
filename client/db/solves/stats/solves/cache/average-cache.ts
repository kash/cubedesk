import {isRangeQuery} from '@/db/memory/query';
import {fetchSolve, fetchSolveCount, fetchSolves, FilterSolvesOptions} from '@/db/solves/query';
import {getAverage} from '@/db/solves/stats/solves/average/get-average';
import {forEachWindowAverage} from '@/db/solves/stats/solves/average/sliding';
import {
	cacheSolveStat,
	clearSingleSolveStatCache,
	fetchAllSolveCaches,
	SolveChange,
	SolveStat,
} from '@/db/solves/stats/solves/caching';
import {Solve} from '@/types/solve';
import {getNumberToDecimalPoints} from '@/util/time';

type BestAverageType = 'avg_pb' | 'avg_worst';
type Beats = (avg: number, cached: number) => boolean;

export function checkForAveragePBUpdate(solve: Solve, change: SolveChange) {
	return updateCachedAverages('avg_pb', solve, change, (avg, cached) => avg < cached);
}

export function checkForAverageWorstUpdate(solve: Solve, change: SolveChange) {
	return updateCachedAverages('avg_worst', solve, change, (avg, cached) => avg > cached);
}

export function checkForCurrentAverageUpdate(solve: Solve, change: SolveChange) {
	const cached = fetchAllSolveCaches({
		type: 'avg_current',
	});

	for (const cach of cached) {
		if (changesMembership(change, cach.filterOptions)) {
			clearSingleSolveStatCache(cach.cacheKey);
			continue;
		}

		if (getFilterRelation(solve, cach.filterOptions) === 'excluded') {
			continue;
		}

		const count = cach.averageCount ?? -1;
		if (change.type === 'create' || count <= 0 || cach.solveIds.has(solve.id)) {
			clearSingleSolveStatCache(cach.cacheKey);
		}
	}
}

function updateCachedAverages(
	type: BestAverageType,
	solve: Solve,
	change: SolveChange,
	beats: Beats,
) {
	const cached = fetchAllSolveCaches({
		type,
		filterOptions: {
			event_type: solve.event_type,
		},
	});

	const updated: typeof cached = [];
	for (const cach of cached) {
		const count = cach.averageCount;
		if (count == null) {
			clearSingleSolveStatCache(cach.cacheKey);
			continue;
		}

		if (change.type !== 'create') {
			if (!recheckAroundChange(type, cach, count, solve, change, beats)) {
				clearSingleSolveStatCache(cach.cacheKey);
			}
			continue;
		}

		const relation = getFilterRelation(solve, cach.filterOptions);
		if (relation === 'excluded') {
			continue;
		}

		const recent =
			relation === 'included' ? fetchSolves(cach.filterOptions, {limit: count}) : [];
		if (recent.length < count || recent[0].id !== solve.id) {
			clearSingleSolveStatCache(cach.cacheKey);
			continue;
		}

		const avg = getNumberToDecimalPoints(getAverage(recent.map((s) => s.time)), 3);
		if (avg <= 0) {
			continue;
		}

		if (beats(avg, cach.time)) {
			updated.push(cach);
		}
		if (avg === cach.time || beats(avg, cach.time)) {
			cacheSolveStat(
				{type, filterOptions: cach.filterOptions, averageCount: count},
				{time: avg, solves: recent},
			);
		}
	}

	return updated;
}

/**
 * Handles an edited or deleted solve that is outside the cached window. Only the windows that contained the
 * solve (or now span the gap it left) can change, so they are the only ones checked against the cached value.
 * Returns false when the cache can't be kept and needs a full recompute.
 */
function recheckAroundChange(
	type: BestAverageType,
	cach: SolveStat,
	count: number,
	solve: Solve,
	change: SolveChange,
	beats: Beats,
): boolean {
	const filter = cach.filterOptions;
	if (cach.solveIds.has(solve.id) || changesMembership(change, filter)) {
		return false;
	}

	const relation = getFilterRelation(solve, filter);
	if (relation === 'excluded') {
		return true;
	}

	const startedAt = solve.started_at;
	if (relation === 'unknown' || startedAt == null || count < 3) {
		return false;
	}

	const removed = change.type === 'delete';
	const current = removed ? null : fetchSolve(solve.id);
	if (!removed && !current) {
		return false;
	}

	const ties = fetchSolveCount({
		...filter,
		started_at: {$gt: startedAt - 1, $lt: startedAt + 1},
	});
	if (ties !== (removed ? 0 : 1)) {
		return false;
	}

	const newer = fetchSolves(
		{...filter, started_at: {$gt: startedAt}},
		{sortBy: 'started_at', limit: count - 1},
	).reverse();
	const older = fetchSolves({...filter, started_at: {$lt: startedAt}}, {limit: count - 1});
	const around = current ? [...newer, current, ...older] : [...newer, ...older];

	let best = 0;
	let bestStart = -1;
	forEachWindowAverage(
		around.map((s) => s.time),
		count,
		(avg, start) => {
			if (avg > 0 && (bestStart < 0 || beats(avg, best))) {
				best = avg;
				bestStart = start;
			}
		},
	);

	if (bestStart < 0) {
		return true;
	}

	const rounded = getNumberToDecimalPoints(best, 3);
	if (rounded === cach.time) {
		return false;
	}

	if (beats(rounded, cach.time)) {
		cacheSolveStat(
			{type, filterOptions: filter, averageCount: count},
			{time: best, solves: around.slice(bestStart, bestStart + count)},
		);
	}

	return true;
}

function changesMembership(change: SolveChange, filterOptions: FilterSolvesOptions) {
	if (change.type !== 'update') {
		return false;
	}

	return change.changedKeys.some((key) => key === 'started_at' || key in filterOptions);
}

function getFilterRelation(
	solve: Solve,
	filterOptions: FilterSolvesOptions,
): 'included' | 'excluded' | 'unknown' {
	for (const key of Object.keys(filterOptions) as Array<keyof FilterSolvesOptions>) {
		const expected = filterOptions[key];
		if (expected === undefined) {
			continue;
		}
		if (isRangeQuery(expected)) {
			return 'unknown';
		}
		if (solve[key] !== expected) {
			return 'excluded';
		}
	}
	return 'included';
}
