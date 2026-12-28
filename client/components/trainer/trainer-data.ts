import {setSsrValue} from '@/actions/ssr';
import {getEventTypeName} from '@/util/cubes/util';
import {PrefetchData} from '@/util/ssr_prefetch';
import {TRPCError} from '@trpc/server';

export const TRAINER_CATALOG_KEY = 'trainer:catalog';

export function getTrainerName(eventType: string, algoType: string) {
	return `${getEventTypeName(eventType) ?? eventType} ${algoType}`;
}

export const prefetchTrainerData: PrefetchData = async (store, req, caller) => {
	if (store.getState().account.me) return;

	const algorithms = await caller.trainer.algorithms();
	const {eventType, algoType} = req.params;
	if (!algorithms.some((algo) => algo.event_type === eventType && algo.algo_type === algoType)) {
		throw new TRPCError({code: 'NOT_FOUND'});
	}

	store.dispatch(setSsrValue(TRAINER_CATALOG_KEY, algorithms));
};
