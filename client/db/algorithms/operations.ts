import {AlgorithmWithProgress} from '@/db/algorithms/init';
import {fetchAlgorithmById} from '@/db/algorithms/query';
import {updateAlgorithmDb} from '@/db/algorithms/update';
import {AlgorithmLearningStateValue, normalizeAlgorithmSolution} from '@/shared/algorithms/progress';
import {generateUUID} from '@/shared/code';
import {AlgorithmOverrideInput} from '@/types/algorithms';
import {trpc} from '@/util/trpc';

function patchAlgorithm(id: string, input: Partial<AlgorithmWithProgress>) {
	const current = fetchAlgorithmById(id);
	if (!current) {
		return;
	}

	updateAlgorithmDb(current, input);
}

export async function deleteAlgorithmOverrides(algo: AlgorithmWithProgress) {
	if (!algo) {
		return;
	}

	if (!algo.demo_mode) {
		await trpc.algorithms.deleteAlgorithmOverride.mutate({algoKey: algo.id});
	}

	patchAlgorithm(algo.id, {
		overrides: null,
	});
}

export async function updateAlgorithmOverrides(
	algo: AlgorithmWithProgress,
	overrides: AlgorithmOverrideInput = {},
) {
	if (!algo) {
		return;
	}

	const current = fetchAlgorithmById(algo.id) ?? algo;
	const merged = {
		...(current.overrides || {}),
		...(overrides || {}),
	};

	if (!algo.demo_mode) {
		await trpc.algorithms.updateAlgorithmOverride.mutate({algoKey: algo.id, input: overrides});
	}

	patchAlgorithm(algo.id, {
		overrides: merged,
	});
}

export function toggleAlgorithmFavorite(algo: AlgorithmWithProgress) {
	if (!algo) {
		return;
	}

	if (!algo.demo_mode) {
		const mutation = algo.favorite ? trpc.algorithms.deleteFavorite : trpc.algorithms.createFavorite;
		void mutation.mutate({cubeKey: algo.id});
	}

	patchAlgorithm(algo.id, {
		favorite: !algo.favorite,
	});
}

export async function setAlgorithmLearningState(
	algo: AlgorithmWithProgress,
	state: AlgorithmLearningStateValue,
) {
	const previous = fetchAlgorithmById(algo.id)?.learning_state ?? algo.learning_state;
	if (previous === state) {
		return;
	}

	patchAlgorithm(algo.id, {learning_state: state});
	if (algo.demo_mode) return;

	try {
		await trpc.algorithms.setLearningState.mutate({cubeKey: algo.id, state});
	} catch (e) {
		patchAlgorithm(algo.id, {learning_state: previous});
		throw e;
	}
}

export async function selectAlgorithmSolution(
	algo: AlgorithmWithProgress,
	solution: string | null,
) {
	await updateAlgorithmOverrides(algo, {
		solution: solution === null ? null : normalizeAlgorithmSolution(solution),
	});
}

export async function addAlgorithmSolution(algo: AlgorithmWithProgress, solution: string) {
	const created = algo.demo_mode
		? {id: generateUUID(), cube_key: algo.id, solution: normalizeAlgorithmSolution(solution)}
		: await trpc.algorithms.addSolution.mutate({cubeKey: algo.id, solution});
	const current = fetchAlgorithmById(algo.id) ?? algo;

	patchAlgorithm(algo.id, {
		user_solutions: [...current.user_solutions, created],
	});

	return created;
}

export async function deleteAlgorithmSolution(algo: AlgorithmWithProgress, id: string) {
	if (!algo.demo_mode) await trpc.algorithms.deleteSolution.mutate({id});
	const current = fetchAlgorithmById(algo.id) ?? algo;

	patchAlgorithm(algo.id, {
		user_solutions: current.user_solutions.filter((solution) => solution.id !== id),
	});
}
