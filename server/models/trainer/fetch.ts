import {getPrisma} from '@/server/database';
import {CATALOG_ID} from '@/server/models/trainer/catalog';
import {createRedisKey, getValueFromRedis, RedisNamespace} from '@/server/services/redis';
import {CatalogAlgorithm, trainerAlgorithmSchema} from '@/shared/trainer/catalog';
import {LEGACY_ZBLL_GROUPS, ZBLL_SET} from '@/shared/trainer/sets';
import {TrainerAlgorithm} from '@/types/trainer';

// Transitional read-only bridge. Never refresh or write the legacy Redis catalog.
export async function fetchTrainerAlgorithms(): Promise<TrainerAlgorithm[]> {
	const db = getPrisma();
	const state = await db.trainerCatalogState.findUnique({where: {id: CATALOG_ID}});
	if (state?.initialized_at) {
		const algorithms = await db.trainerAlgorithm.findMany({
			where: {active: true},
			orderBy: {id: 'asc'},
		});
		return algorithms.map((algorithm) =>
			withZbllSet(trainerAlgorithmSchema.parse(algorithm)),
		);
	}
	const cached = await getValueFromRedis(createRedisKey(RedisNamespace.TRAINER_DATA));
	if (!cached) return [];
	const parsed: unknown = JSON.parse(cached);
	if (!Array.isArray(parsed))
		throw new Error(
			'The legacy trainer catalog is invalid. An administrator needs to import the CSV.',
		);
	return parsed
		.map((record) => withZbllSet(trainerAlgorithmSchema.parse(withEventType(record))))
		.filter((record) => record.active);
}

const LEGACY_ZBLL_SETS = Object.keys(LEGACY_ZBLL_GROUPS);

function withZbllSet(algorithm: CatalogAlgorithm): CatalogAlgorithm {
	const index = LEGACY_ZBLL_SETS.indexOf(algorithm.algo_type);
	if (algorithm.event_type !== '333' || index === -1) return algorithm;
	return {
		...algorithm,
		algo_type: ZBLL_SET,
		group_name: LEGACY_ZBLL_GROUPS[algorithm.algo_type],
		sort_order: index * 1000 + (Number(algorithm.name) || 0),
	};
}

// The legacy catalog was written before cube_type was renamed to event_type
function withEventType(record: unknown) {
	if (!record || typeof record !== 'object' || !('cube_type' in record)) return record;
	const {cube_type, ...rest} = record as Record<string, unknown>;
	return {event_type: cube_type, ...rest};
}
