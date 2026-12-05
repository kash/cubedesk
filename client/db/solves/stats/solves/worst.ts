import {checkForAverageWorstUpdate} from '@/db/solves/stats/solves/cache/average-cache';
import {checkForSingleWorstUpdate} from '@/db/solves/stats/solves/cache/single-cache';
import {SolveChange} from '@/db/solves/stats/solves/caching';
import {Solve} from '@/types/solve';

export function checkForWorst(solve: Solve, change: SolveChange) {
	checkForSingleWorstUpdate(solve);
	checkForAverageWorstUpdate(solve, change);
}
