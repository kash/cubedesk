import {setSsrValue} from '@/actions/ssr';
import {getEventTypeName} from '@/util/cubes/util';
import {PrefetchData} from '@/util/ssr_prefetch';
import {TRPCError} from '@trpc/server';

export const ALGORITHM_CATALOG_KEY = 'algorithms:catalog';
export const CUSTOM_ALGORITHM_TYPE = 'Custom';

export function getAlgorithmSetName(eventType: string, algoType: string) {
	return `${getEventTypeName(eventType) ?? eventType} ${algoType}`;
}

export const prefetchAlgorithmCatalog: PrefetchData = async (store, _req, caller) => {
	if (store.getState().account.me) return;

	store.dispatch(setSsrValue(ALGORITHM_CATALOG_KEY, await caller.algorithms.catalog()));
};

export const prefetchAlgorithmSet: PrefetchData = async (store, req, caller) => {
	if (store.getState().account.me) return;

	const algorithms = await caller.algorithms.catalog();
	const {eventType, algoType, caseId} = req.params;
	if (
		!algorithms.some(
			(algo) =>
				algo.event_type === eventType &&
				algo.algo_type === algoType &&
				(!caseId || algo.id === caseId),
		)
	) {
		throw new TRPCError({code: 'NOT_FOUND'});
	}

	store.dispatch(setSsrValue(ALGORITHM_CATALOG_KEY, algorithms));
};
