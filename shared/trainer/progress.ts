export const TRAINER_LEARNING_STATES = ['not_started', 'learning', 'learned'] as const;

export type TrainerLearningStateValue = (typeof TRAINER_LEARNING_STATES)[number];

export const TRAINER_LEARNING_STATE_LABELS: Record<TrainerLearningStateValue, string> = {
	not_started: 'Not tracked',
	learning: 'Learning',
	learned: 'Learned',
};

export const MAX_TRAINER_SOLUTION_LENGTH = 1000;
export const MAX_TRAINER_SOLUTIONS_PER_CASE = 20;

export function normalizeTrainerSolution(solution: string) {
	return solution.trim().replace(/\s+/g, ' ');
}

export function splitTrainerSolutions(...values: Array<string | null | undefined>) {
	const seen = new Set<string>();
	const solutions: string[] = [];
	for (const value of values) {
		for (const line of (value ?? '').split('\n')) {
			const solution = normalizeTrainerSolution(line);
			if (!solution || seen.has(solution)) continue;
			seen.add(solution);
			solutions.push(solution);
		}
	}
	return solutions;
}
