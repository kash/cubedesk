import {getActiveAlgorithmSolution} from '@/components/algorithms/util/solutions';
import {AlgorithmWithProgress} from '@/db/algorithms/init';

// Overrides flattened back into the record; no `overrides` key
export type CleanAlgorithm = Omit<AlgorithmWithProgress, 'overrides'>;

export function cleanAlgorithm(algo: AlgorithmWithProgress): CleanAlgorithm {
	const ov = algo.overrides || {};

	const newAlgo: CleanAlgorithm = {
		...algo,
		rotate: algo.rotate ?? 0,
		favorite: algo.favorite,
	};

	// Saved overrides include their own ID and metadata. Only merge editable fields
	// so actions such as favoriting continue to target the original algorithm case.
	for (const key of ['name', 'rotate', 'scrambles']) {
		if (ov[key] !== null && ov[key] !== undefined) {
			newAlgo[key] = ov[key];
		}
	}

	newAlgo.solution = getActiveAlgorithmSolution(algo);

	return newAlgo;
}
