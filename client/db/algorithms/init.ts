import {MemoryTable} from '@/db/memory/table';
import {AlgorithmLearningStateValue} from '@/shared/algorithms/progress';
import {
	Algorithm,
	AlgorithmFavorite,
	AlgorithmOverrideInput,
	AlgorithmProgressRecord,
	AlgorithmRecord,
	AlgorithmUserSolution,
	CustomAlgorithmWithUser,
} from '@/types/algorithms';
import {Serialized} from '@/types/serialized';

export interface AlgorithmWithProgress extends AlgorithmRecord {
	demo_mode?: boolean;
	overrides?: AlgorithmOverrideInput | null;
	favorite?: boolean;
	learning_state: AlgorithmLearningStateValue;
	user_solutions: AlgorithmUserSolution[];
}

export type DemoAlgorithmSettings = Pick<
	AlgorithmWithProgress,
	'id' | 'overrides' | 'favorite' | 'user_solutions'
> & {learning_state: AlgorithmLearningStateValue | 'learning' | 'not_started'};

let algorithmDb: MemoryTable<AlgorithmWithProgress> | null = null;

export function getAlgorithmDb(): MemoryTable<AlgorithmWithProgress> | null {
	return algorithmDb;
}

export function initDemoAlgorithmDb(algos: Algorithm[], settings: DemoAlgorithmSettings[]) {
	algorithmDb = createDemoAlgorithmDb(algos, settings);
}

function normalizeLearningState(
	state?: DemoAlgorithmSettings['learning_state'],
): AlgorithmLearningStateValue {
	if (state === 'learning' || state === 'not_learned') return 'not_learned';
	return state === 'learned' ? 'learned' : 'no_data';
}

export function createDemoAlgorithmDb(algos: Algorithm[], settings: DemoAlgorithmSettings[]) {
	const byId = new Map(settings.map((row) => [row.id, row]));
	const table = new MemoryTable<AlgorithmWithProgress>();
	for (const algo of algos) {
		const saved = byId.get(algo.id);
		const state = saved?.learning_state;
		table.insert({
			...algo,
			user_solutions: [],
			...saved,
			favorite: state === 'learning' || saved?.favorite,
			learning_state: normalizeLearningState(state),
			demo_mode: true,
		});
	}
	return table;
}

export function initAlgorithmDb(
	customAlgos: Array<Serialized<CustomAlgorithmWithUser>>,
	algos: Algorithm[],
	overrides: AlgorithmOverrideInput[],
	favorites: Array<Serialized<AlgorithmFavorite>>,
	progress: AlgorithmProgressRecord[],
	solutions: AlgorithmUserSolution[],
) {
	if (typeof window === 'undefined') {
		return;
	}

	const table = resetAlgorithmDb();

	const overrideMap = Object.fromEntries(
		overrides.map((override) => [override.cube_key, override]),
	);
	const faves = Object.fromEntries(favorites.map((favorite) => [favorite.cube_key, favorite]));
	const learningStates = new Map(
		progress.map((record) => [record.cube_key, record.learning_state]),
	);
	const solutionsByKey = new Map<string, AlgorithmUserSolution[]>();
	for (const solution of solutions) {
		const list = solutionsByKey.get(solution.cube_key) ?? [];
		list.push(solution);
		solutionsByKey.set(solution.cube_key, list);
	}

	for (const algo of [...algos, ...customAlgos]) {
		const insert: AlgorithmWithProgress = {
			...algo,
			overrides: null,
			favorite: false,
			learning_state: normalizeLearningState(learningStates.get(algo.id)),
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

export function resetAlgorithmDb() {
	algorithmDb = new MemoryTable<AlgorithmWithProgress>();
	return algorithmDb;
}
