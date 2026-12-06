import {TrainerAlgorithmExtended} from '@/db/trainer/init';
import {fetchTrainerAlgorithmById} from '@/db/trainer/query';
import {updateTrainerDb} from '@/db/trainer/update';
import {normalizeTrainerSolution, TrainerLearningStateValue} from '@/shared/trainer/progress';
import {AlgorithmOverrideInput} from '@/types/trainer';
import {trpc} from '@/util/trpc';

function patchTrainerAlgorithm(id: string, input: Partial<TrainerAlgorithmExtended>) {
	const current = fetchTrainerAlgorithmById(id);
	if (!current) {
		return;
	}

	updateTrainerDb(current, input);
}

export async function deleteTrainerAlgoOverrides(algo: TrainerAlgorithmExtended) {
	if (!algo) {
		return;
	}

	await trpc.trainer.deleteAlgorithmOverride.mutate({
		algoKey: algo.id!,
	});

	patchTrainerAlgorithm(algo.id, {
		overrides: null,
	});
}

export async function updateTrainerAlgoOverrides(
	algo: TrainerAlgorithmExtended,
	overrides: AlgorithmOverrideInput = {},
) {
	if (!algo) {
		return;
	}

	const current = fetchTrainerAlgorithmById(algo.id) ?? algo;
	const merged = {
		...(current.overrides || {}),
		...(overrides || {}),
	};

	await trpc.trainer.updateAlgorithmOverride.mutate({
		algoKey: algo.id!,
		input: overrides,
	});

	patchTrainerAlgorithm(algo.id, {
		overrides: merged,
	});
}

export function toggleTrainerAlgoFavorite(algo: TrainerAlgorithmExtended) {
	if (!algo) {
		return;
	}

	if (algo.favorite) {
		// Delete if already exists
		trpc.trainer.deleteFavorite.mutate({
			cubeKey: algo.id!,
		});
	} else {
		// Create if doesn't exist
		trpc.trainer.createFavorite.mutate({
			cubeKey: algo.id!,
		});
	}

	patchTrainerAlgorithm(algo.id, {
		favorite: !algo.favorite,
	});
}

export async function setTrainerLearningState(
	algo: TrainerAlgorithmExtended,
	state: TrainerLearningStateValue,
) {
	const previous = fetchTrainerAlgorithmById(algo.id)?.learning_state ?? algo.learning_state;
	if (previous === state) {
		return;
	}

	patchTrainerAlgorithm(algo.id, {learning_state: state});

	try {
		await trpc.trainer.setLearningState.mutate({cubeKey: algo.id, state});
	} catch (e) {
		patchTrainerAlgorithm(algo.id, {learning_state: previous});
		throw e;
	}
}

export async function selectTrainerSolution(
	algo: TrainerAlgorithmExtended,
	solution: string | null,
) {
	await updateTrainerAlgoOverrides(algo, {
		solution: solution === null ? null : normalizeTrainerSolution(solution),
	});
}

export async function addTrainerSolution(algo: TrainerAlgorithmExtended, solution: string) {
	const created = await trpc.trainer.addSolution.mutate({cubeKey: algo.id, solution});
	const current = fetchTrainerAlgorithmById(algo.id) ?? algo;

	patchTrainerAlgorithm(algo.id, {
		user_solutions: [...current.user_solutions, created],
	});

	return created;
}

export async function deleteTrainerSolution(algo: TrainerAlgorithmExtended, id: string) {
	await trpc.trainer.deleteSolution.mutate({id});
	const current = fetchTrainerAlgorithmById(algo.id) ?? algo;

	patchTrainerAlgorithm(algo.id, {
		user_solutions: current.user_solutions.filter((solution) => solution.id !== id),
	});
}
