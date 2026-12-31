export const ALGORITHM_LEARNING_STATES = ['not_started', 'learning', 'learned'] as const;

export type AlgorithmLearningStateValue = (typeof ALGORITHM_LEARNING_STATES)[number];

export const ALGORITHM_LEARNING_STATE_LABELS: Record<AlgorithmLearningStateValue, string> = {
	not_started: 'Not tracked',
	learning: 'Learning',
	learned: 'Learned',
};

export const MAX_ALGORITHM_SOLUTION_LENGTH = 1000;
export const MAX_ALGORITHM_SOLUTIONS_PER_CASE = 20;

export function normalizeAlgorithmSolution(solution: string) {
	return solution.trim().replace(/\s+/g, ' ');
}

export function splitAlgorithmSolutions(...values: Array<string | null | undefined>) {
	const seen = new Set<string>();
	const solutions: string[] = [];
	for (const value of values) {
		for (const line of (value ?? '').split('\n')) {
			const solution = normalizeAlgorithmSolution(line);
			if (!solution || seen.has(solution)) continue;
			seen.add(solution);
			solutions.push(solution);
		}
	}
	return solutions;
}
