import {FetchOptions, RecordQuery} from '@/db/memory/query';
import {getSolveDb} from '@/db/solves/init';
import {Solve} from '@/types/solve';
import {getEventTypeInfoById} from '@/util/cubes/util';

export type FilterSolvesOptions = RecordQuery<Solve>;
export type SolveFetchOptions = FetchOptions<Solve>;

export function fetchLastSolve(options: FilterSolvesOptions = {}) {
	return fetchSingleSolve(options);
}

export function fetchSolve(solve: string | Pick<Solve, 'id'>): Solve | null {
	return getSolveDb().get(typeof solve === 'string' ? solve : solve.id);
}

export function fetchLastEventTypeForSession(sessionId: string): string | null {
	return fetchLastSolve({session_id: sessionId})?.event_type ?? null;
}

// Same as fetchSolves but returns the first in array (if any)
export function fetchSingleSolve(
	options: FilterSolvesOptions = {},
	fetchOptions?: SolveFetchOptions,
) {
	const solves = fetchSolves(options, {...fetchOptions, limit: 1});

	if (!solves.length) {
		return null;
	}

	return solves[0];
}

export function getLinkedTrainerSolveIds(sourceIds: ReadonlySet<string>) {
	const ids: string[] = [];
	if (!sourceIds.size) return ids;
	for (const solve of getSolveDb().all()) {
		if (solve.source_solve_id && sourceIds.has(solve.source_solve_id)) ids.push(solve.id);
	}
	return ids;
}

let trainerCountsRevision = -1;
let trainerCounts = new Map<string, Map<string, number>>();

export function fetchTrainerSolveCounts(eventType: string) {
	const db = getSolveDb();
	if (trainerCountsRevision !== db.revision) {
		trainerCounts = new Map();
		for (const solve of db.all()) {
			if (!solve.trainer_name) continue;
			let counts = trainerCounts.get(solve.event_type);
			if (!counts) {
				counts = new Map();
				trainerCounts.set(solve.event_type, counts);
			}
			counts.set(solve.trainer_name, (counts.get(solve.trainer_name) ?? 0) + 1);
		}
		trainerCountsRevision = db.revision;
	}
	return trainerCounts.get(eventType);
}

type EventTypeCount = {
	event_type: string;
	count: number;
};

let eventTypeCountsRevision = -1;
let eventTypeCounts = new Map<string, number>();

function countEventTypesSolved(sessionId?: string) {
	const revision = getSolveDb().revision;
	if (!sessionId && revision === eventTypeCountsRevision) {
		return eventTypeCounts;
	}

	const counts = new Map<string, number>();
	const solves = fetchSolves({
		session_id: sessionId,
		dnf: false,
		from_timer: true,
		time: {$gt: 0},
	});

	for (const solve of solves) {
		counts.set(solve.event_type, (counts.get(solve.event_type) ?? 0) + 1);
	}

	if (!sessionId) {
		eventTypeCountsRevision = revision;
		eventTypeCounts = counts;
	}
	return counts;
}

export function fetchAllEventTypesSolved(defaultsOnly = false, sessionId?: string) {
	const list: EventTypeCount[] = [];
	for (const [eventType, count] of countEventTypesSolved(sessionId)) {
		const ct = getEventTypeInfoById(eventType);
		if (!ct || (defaultsOnly && !ct.default)) {
			continue;
		}
		list.push({event_type: eventType, count});
	}

	list.sort((a, b) => b.count - a.count);

	return list;
}

export function fetchSolveCount(options: FilterSolvesOptions = {}) {
	return getSolveDb().count(options);
}

export function fetchDemoSolveCount(filter: Partial<Solve>) {
	return fetchSolveCount({demo_mode: true, from_timer: filter.from_timer === true});
}

/**
 * Returns matching solves, newest first unless another sort is given
 */
export function fetchSolves(
	options: FilterSolvesOptions = {},
	fetchOptions: SolveFetchOptions = {},
) {
	const {sortBy, sortInverse, offset, limit} = fetchOptions;

	return getSolveDb().find(options, {
		...(sortBy
			? {sortBy, sortInverse: !!sortInverse}
			: {sortBy: 'started_at', sortInverse: true}),
		offset,
		limit,
	});
}
