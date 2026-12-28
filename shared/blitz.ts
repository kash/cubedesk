export const BLITZ_DURATION_MS = 3 * 60 * 1000;

export interface BlitzSolve {
	ms: number;
	penalty: '+2' | 'DNF' | null;
	scramble: string;
	startedAt: number;
}

export function blitzTimeMs(solve: BlitzSolve) {
	return solve.ms + (solve.penalty === '+2' ? 2000 : 0);
}

export function blitzRemainingMs(solves: BlitzSolve[]) {
	return solves.reduce((left, solve) => left - blitzTimeMs(solve), BLITZ_DURATION_MS);
}

export function blitzScore(solves: BlitzSolve[]) {
	return solves.filter((solve) => solve.penalty !== 'DNF').length;
}
