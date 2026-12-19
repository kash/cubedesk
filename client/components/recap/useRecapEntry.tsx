import {hasRecap, RECAP_YEAR} from '@/db/solves/stats/recap';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import React, {lazy, ReactNode, Suspense, useMemo, useState} from 'react';

const RECAP_QUERY_PARAM = 'recap';
const RecapDialog = lazy(() => import('@/components/recap/RecapDialog'));

interface RecapEntry {
	year: number | null;
	openRecap: () => void;
	dialog: ReactNode;
}

export function useRecapEntry(): RecapEntry {
	const solveUpdate = useSolveDb();
	const available = useMemo(hasRecap, [solveUpdate]);
	const [open, setOpen] = useState(
		() =>
			typeof window !== 'undefined' &&
			new URLSearchParams(window.location.search).has(RECAP_QUERY_PARAM),
	);

	return {
		year: available ? RECAP_YEAR : null,
		openRecap: () => setOpen(true),
		dialog:
			open && available ? (
				<Suspense fallback={null}>
					<RecapDialog open onOpenChange={setOpen} />
				</Suspense>
			) : null,
	};
}
