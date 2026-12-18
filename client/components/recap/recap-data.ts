import type {SharedRecap} from '@/types/recap';
import {setSsrValue} from '@/actions/ssr';
import {PrefetchData, toWireFormat} from '@/util/ssr_prefetch';

export function getSharedRecapKey(code: string) {
	return `recap-${code}`;
}

export const prefetchSharedRecap: PrefetchData = async (store, req, caller) => {
	const code = String(req.params.code);
	const shared = await caller.recap.getByCode({code});

	return store.dispatch(
		setSsrValue(getSharedRecapKey(code), toWireFormat(shared) as SharedRecap),
	);
};
