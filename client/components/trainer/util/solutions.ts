import type {TrainerAlgorithmExtended} from '@/db/trainer/init';
import {normalizeTrainerSolution, splitTrainerSolutions} from '@/shared/trainer/progress';

export interface TrainerSolutionOption {
	solution: string;
	isDefault: boolean;
	userSolutionId?: string;
}

type SolutionSource = Pick<
	TrainerAlgorithmExtended,
	'solution' | 'alt_solutions' | 'overrides' | 'user_solutions'
>;

export function getSelectedTrainerSolution(algo: SolutionSource) {
	const selected = algo.overrides?.solution;
	return selected ? normalizeTrainerSolution(selected) : null;
}

export function getTrainerSolutionOptions(algo: SolutionSource): TrainerSolutionOption[] {
	const options: TrainerSolutionOption[] = splitTrainerSolutions(
		algo.solution,
		algo.alt_solutions,
	).map((solution) => ({solution, isDefault: true}));
	const seen = new Set(options.map((option) => option.solution));

	for (const userSolution of algo.user_solutions ?? []) {
		const solution = normalizeTrainerSolution(userSolution.solution);
		if (!solution || seen.has(solution)) continue;
		seen.add(solution);
		options.push({solution, isDefault: false, userSolutionId: userSolution.id});
	}

	const selected = getSelectedTrainerSolution(algo);
	if (selected && !seen.has(selected)) {
		options.push({solution: selected, isDefault: false});
	}

	return options;
}

export function getActiveTrainerSolution(algo: SolutionSource) {
	return (
		getSelectedTrainerSolution(algo) ??
		splitTrainerSolutions(algo.solution, algo.alt_solutions)[0] ??
		''
	);
}
