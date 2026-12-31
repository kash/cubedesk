import {getPrisma} from '@/server/database';
import {CATALOG_ID} from '@/server/models/algorithms/catalog';
import {algorithmSchema, CatalogAlgorithm} from '@/shared/algorithms/catalog';
import {LEGACY_ZBLL_GROUPS, ZBLL_SET} from '@/shared/algorithms/sets';
import {Algorithm} from '@/types/algorithms';

export async function fetchAlgorithms(): Promise<Algorithm[]> {
	const db = getPrisma();
	const state = await db.algorithmCatalogState.findUnique({
		where: {id: CATALOG_ID},
		select: {initialized_at: true},
	});
	if (!state?.initialized_at) return [];

	const algorithms = await db.algorithm.findMany({
		where: {active: true},
		orderBy: {id: 'asc'},
	});
	return algorithms.map((algorithm) => withZbllSet(algorithmSchema.parse(algorithm)));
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
