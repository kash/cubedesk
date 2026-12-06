import {getActiveTrainerSolution} from '@/components/trainer/util/solutions';
import {TrainerAlgorithmExtended} from '@/db/trainer/init';

// Overrides flattened back into the record; no `overrides` key
export type TrainerAlgorithmClean = Omit<TrainerAlgorithmExtended, 'overrides'>;

export function cleanTrainerAlgorithm(algo: TrainerAlgorithmExtended): TrainerAlgorithmClean {
	const ov = algo.overrides || {};

	const newAlgo: TrainerAlgorithmClean = {
		...algo,
		rotate: algo.rotate ?? 0,
		favorite: algo.favorite,
	};

	// Saved overrides include their own ID and metadata. Only merge editable fields
	// so actions such as favoriting continue to target the original trainer case.
	for (const key of ['name', 'rotate', 'scrambles']) {
		if (ov[key] !== null && ov[key] !== undefined) {
			newAlgo[key] = ov[key];
		}
	}

	newAlgo.solution = getActiveTrainerSolution(algo);

	return newAlgo;
}
