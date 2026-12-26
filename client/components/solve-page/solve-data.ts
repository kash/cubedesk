import {setSsrValue} from '@/actions/ssr';
import {PrefetchData, ServerCaller} from '@/util/ssr_prefetch';

export type SharedSolve = Awaited<ReturnType<ServerCaller['solve']['getByShareCode']>>;

export function getSharedSolveKey(shareCode: string) {
	return `solve-${shareCode}`;
}

export const prefetchSolveData: PrefetchData = async (store, req, caller) => {
	const shareCode = String(req.params.shareCode);
	const solve = await caller.solve.getByShareCode({shareCode});

	return store.dispatch(setSsrValue(getSharedSolveKey(shareCode), solve));
};
