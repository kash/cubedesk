import {fetchSolveCount, fetchSolves, FilterSolvesOptions} from '@/db/solves/query';

export function getTotalSolveTime(filterOption: FilterSolvesOptions): number {
	const solves = fetchSolves(filterOption);
	let total = 0;

	for (const solve of solves) {
		total += solve.dnf ? (solve.raw_time ?? 0) : solve.time;
	}

	return total;
}

export function getTotalSolveCount(filterOption: FilterSolvesOptions) {
	return fetchSolveCount(filterOption);
}
