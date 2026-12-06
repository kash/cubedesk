import type {TrainerAlgorithmExtended} from '@/db/trainer/init';
import {normalizeAlgorithm} from '@/shared/trainer/last-layer';
import {normalizeTrainerSolution, splitTrainerSolutions} from '@/shared/trainer/progress';

export type TrainerSolutionSource = 'default' | 'popular' | 'user';

export interface TrainerSolutionOption {
	solution: string;
	source: TrainerSolutionSource;
	userSolutionId?: string;
}

type SolutionSource = Pick<
	TrainerAlgorithmExtended,
	'solution' | 'alt_solutions' | 'overrides' | 'user_solutions' | 'popular_solutions'
>;

export function getSelectedTrainerSolution(algo: SolutionSource) {
	const selected = algo.overrides?.solution;
	return selected ? normalizeTrainerSolution(selected) : null;
}

export function getTrainerSolutionOptions(algo: SolutionSource): TrainerSolutionOption[] {
	const options: TrainerSolutionOption[] = [];
	const seen = new Set<string>();

	function add(solution: string, source: TrainerSolutionSource, userSolutionId?: string) {
		const normalized = normalizeTrainerSolution(solution);
		const key = normalizeAlgorithm(normalized);
		if (!normalized || seen.has(key)) return;
		seen.add(key);
		options.push({solution: normalized, source, userSolutionId});
	}

	for (const solution of splitTrainerSolutions(algo.solution, algo.alt_solutions)) {
		add(solution, 'default');
	}
	for (const solution of algo.popular_solutions ?? []) {
		add(solution, 'popular');
	}
	for (const userSolution of algo.user_solutions ?? []) {
		add(userSolution.solution, 'user', userSolution.id);
	}

	const selected = getSelectedTrainerSolution(algo);
	if (selected && !options.some((option) => option.solution === selected)) {
		add(selected, 'user');
	}

	return options;
}

export function getActiveTrainerSolution(algo: SolutionSource) {
	return (
		getSelectedTrainerSolution(algo) ??
		splitTrainerSolutions(algo.solution, algo.alt_solutions)[0] ??
		algo.popular_solutions?.[0] ??
		''
	);
}
