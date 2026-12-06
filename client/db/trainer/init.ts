import {MemoryTable} from '@/db/memory/table';
import {TrainerLearningStateValue} from '@/shared/trainer/progress';
import {Serialized} from '@/types/serialized';
import {
	AlgorithmOverrideInput,
	CustomTrainerWithUser,
	TrainerAlgorithm,
	TrainerAlgorithmRecord,
	TrainerFavorite,
	TrainerProgressRecord,
	TrainerUserSolution,
} from '@/types/trainer';

export interface TrainerAlgorithmExtended extends TrainerAlgorithmRecord {
	overrides?: AlgorithmOverrideInput | null;
	favorite?: boolean;
	learning_state: TrainerLearningStateValue;
	user_solutions: TrainerUserSolution[];
}

// Refetched on every load, so it is never persisted. Null until trainer data has loaded.
let trainerDb: MemoryTable<TrainerAlgorithmExtended> | null = null;

export function getTrainerDb(): MemoryTable<TrainerAlgorithmExtended> | null {
	return trainerDb;
}

export function initTrainerDb(
	customAlgos: Array<Serialized<CustomTrainerWithUser>>,
	algos: TrainerAlgorithm[],
	overrides: AlgorithmOverrideInput[],
	favorites: Array<Serialized<TrainerFavorite>>,
	progress: TrainerProgressRecord[],
	solutions: TrainerUserSolution[],
) {
	if (typeof window === 'undefined') {
		return;
	}

	const table = resetTrainerDb();

	const overrideMap = Object.fromEntries(
		overrides.map((override) => [override.cube_key, override]),
	);
	const faves = Object.fromEntries(favorites.map((favorite) => [favorite.cube_key, favorite]));
	const learningStates = new Map(
		progress.map((record) => [record.cube_key, record.learning_state]),
	);
	const solutionsByKey = new Map<string, TrainerUserSolution[]>();
	for (const solution of solutions) {
		const list = solutionsByKey.get(solution.cube_key) ?? [];
		list.push(solution);
		solutionsByKey.set(solution.cube_key, list);
	}

	for (const algo of [...algos, ...customAlgos]) {
		const insert: TrainerAlgorithmExtended = {
			...algo,
			overrides: null,
			favorite: false,
			learning_state: learningStates.get(algo.id) ?? 'not_started',
			user_solutions: solutionsByKey.get(algo.id) ?? [],
		};

		const overrides = overrideMap[algo.id];
		if (overrides) {
			insert.overrides = overrides;
		}

		if (faves[algo.id]) {
			insert.favorite = true;
		}

		try {
			table.insert(insert);
		} catch (e) {
			console.error(e);
		}
	}
}

export function resetTrainerDb() {
	trainerDb = new MemoryTable<TrainerAlgorithmExtended>();
	return trainerDb;
}
