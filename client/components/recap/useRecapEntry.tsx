import {getRecapYears} from '@/db/solves/stats/recap';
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
	// eslint-disable-next-line react-hooks/exhaustive-deps
	const years = useMemo(() => getRecapYears(), [solveUpdate]);
	const [open, setOpen] = useState(
		() =>
			typeof window !== 'undefined' &&
			new URLSearchParams(window.location.search).has(RECAP_QUERY_PARAM),
	);

	return {
		year: years[0] ?? null,
		openRecap: () => setOpen(true),
		dialog:
			open && years.length > 0 ? (
				<Suspense fallback={null}>
					<RecapDialog years={years} open onOpenChange={setOpen} />
				</Suspense>
			) : null,
	};
}
