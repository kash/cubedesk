import {getMe} from '@/components/store';
import {getAlgorithmDb, initAlgorithmDb, initDemoAlgorithmDb} from '@/db/algorithms/init';
import {loadDemoAlgorithmSettings} from '@/db/persist/demo';
import {
	Algorithm,
	AlgorithmFavorite,
	AlgorithmOverrideInput,
	CustomAlgorithmWithUser,
} from '@/types/algorithms';
import {Serialized} from '@/types/serialized';
import {emitEvent} from '@/util/event_handler';
import {trpc} from '@/util/trpc';

const FRESH_MS = 60 * 1000;

let pending: Promise<void> | null = null;
let loadedAt = 0;

export function hasFreshAlgorithmData() {
	return !!getAlgorithmDb() && Date.now() - loadedAt < FRESH_MS;
}

export function initAlgorithmData(catalog?: Algorithm[] | null): Promise<void> {
	if (!pending)
		pending = loadAlgorithmData(catalog)
			.then(() => {
				loadedAt = Date.now();
			})
			.finally(() => {
				pending = null;
			});
	return pending;
}

async function loadAlgorithmData(catalog?: Algorithm[] | null) {
	if (!getMe()) {
		const [algos, settings] = await Promise.all([
			catalog ?? trpc.algorithms.catalog.query(),
			loadDemoAlgorithmSettings(),
		]);
		initDemoAlgorithmDb(algos, settings);
		emitEvent('algorithmDbUpdatedEvent');
		return;
	}

	const [customAlgos, algos, overrides, favorites, progress, solutions] = await Promise.all([
		trpc.customAlgorithm.list.query(),
		trpc.algorithms.catalog.query(),
		trpc.algorithms.listAlgorithmOverrides.query(),
		trpc.algorithms.listFavorites.query(),
		trpc.algorithms.listProgress.query(),
		trpc.algorithms.listSolutions.query(),
	]);

	initAlgorithmDb(
		customAlgos as Array<Serialized<CustomAlgorithmWithUser>>,
		algos,
		overrides as AlgorithmOverrideInput[],
		favorites as Array<Serialized<AlgorithmFavorite>>,
		progress,
		solutions,
	);
	emitEvent('algorithmDbUpdatedEvent');
}
