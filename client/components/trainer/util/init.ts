import {getMe} from '@/components/store';
import {loadDemoTrainerSettings} from '@/db/persist/demo';
import {getTrainerDb, initDemoTrainerDb, initTrainerDb} from '@/db/trainer/init';
import {Serialized} from '@/types/serialized';
import {
	AlgorithmOverrideInput,
	CustomTrainerWithUser,
	TrainerAlgorithm,
	TrainerFavorite,
} from '@/types/trainer';
import {emitEvent} from '@/util/event_handler';
import {trpc} from '@/util/trpc';

const FRESH_MS = 60 * 1000;

let pending: Promise<void> | null = null;
let loadedAt = 0;

export function hasFreshTrainerData() {
	return !!getTrainerDb() && Date.now() - loadedAt < FRESH_MS;
}

export function initTrainerData(catalog?: TrainerAlgorithm[] | null): Promise<void> {
	if (!pending)
		pending = loadTrainerData(catalog)
			.then(() => {
				loadedAt = Date.now();
			})
			.finally(() => {
				pending = null;
			});
	return pending;
}

async function loadTrainerData(catalog?: TrainerAlgorithm[] | null) {
	if (!getMe()) {
		const [algos, settings] = await Promise.all([
			catalog ?? trpc.trainer.algorithms.query(),
			loadDemoTrainerSettings(),
		]);
		initDemoTrainerDb(algos, settings);
		emitEvent('trainerDbUpdatedEvent');
		return;
	}

	const [customAlgos, algos, overrides, favorites, progress, solutions] = await Promise.all([
		trpc.customTrainer.list.query(),
		trpc.trainer.algorithms.query(),
		trpc.trainer.listAlgorithmOverrides.query(),
		trpc.trainer.listFavorites.query(),
		trpc.trainer.listProgress.query(),
		trpc.trainer.listSolutions.query(),
	]);

	initTrainerDb(
		customAlgos as Array<Serialized<CustomTrainerWithUser>>,
		algos,
		overrides as AlgorithmOverrideInput[],
		favorites as Array<Serialized<TrainerFavorite>>,
		progress,
		solutions,
	);
	emitEvent('trainerDbUpdatedEvent');
}
