import type {AlgorithmWithProgress} from '@/db/algorithms/init';
import {normalizeAlgorithm} from '@/shared/algorithms/last-layer';
import {normalizeAlgorithmSolution, splitAlgorithmSolutions} from '@/shared/algorithms/progress';

export type AlgorithmSolutionSource = 'default' | 'popular' | 'user';

export interface AlgorithmSolutionOption {
	solution: string;
	source: AlgorithmSolutionSource;
	userSolutionId?: string;
}

type SolutionSource = Pick<
	AlgorithmWithProgress,
	'solution' | 'alt_solutions' | 'overrides' | 'user_solutions' | 'popular_solutions'
>;

export function getSelectedAlgorithmSolution(algo: SolutionSource) {
	const selected = algo.overrides?.solution;
	return selected ? normalizeAlgorithmSolution(selected) : null;
}

export function getAlgorithmSolutionOptions(algo: SolutionSource): AlgorithmSolutionOption[] {
	const options: AlgorithmSolutionOption[] = [];
	const seen = new Set<string>();

	function add(solution: string, source: AlgorithmSolutionSource, userSolutionId?: string) {
		const normalized = normalizeAlgorithmSolution(solution);
		const key = normalizeAlgorithm(normalized);
		if (!normalized || seen.has(key)) return;
		seen.add(key);
		options.push({solution: normalized, source, userSolutionId});
	}

	for (const solution of splitAlgorithmSolutions(algo.solution, algo.alt_solutions)) {
		add(solution, 'default');
	}
	for (const solution of algo.popular_solutions ?? []) {
		add(solution, 'popular');
	}
	for (const userSolution of algo.user_solutions ?? []) {
		add(userSolution.solution, 'user', userSolution.id);
	}

	const selected = getSelectedAlgorithmSolution(algo);
	if (selected && !options.some((option) => option.solution === selected)) {
		add(selected, 'user');
	}

	return options;
}

export function getActiveAlgorithmSolution(algo: SolutionSource) {
	return (
		getSelectedAlgorithmSolution(algo) ??
		splitAlgorithmSolutions(algo.solution, algo.alt_solutions)[0] ??
		algo.popular_solutions?.[0] ??
		''
	);
}
