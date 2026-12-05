import {setSsrValue} from '@/actions/ssr';
import {Solve} from '@/types/solve';
import {PrefetchData, toWireFormat} from '@/util/ssr_prefetch';

export const prefetchSolveData: PrefetchData = async (store, req, caller) => {
	const shareCode = String(req.params.shareCode);
	const solve = await caller.solve.getByShareCode({shareCode});

	return store.dispatch(setSsrValue(shareCode, toWireFormat(solve) as Solve));
};
