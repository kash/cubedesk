import {ALGORITHM_CATALOG_KEY} from '@/components/algorithms/algorithm-data';
import {hasFreshAlgorithmData, initAlgorithmData} from '@/components/algorithms/util/init';
import {createDemoAlgorithmDb, getAlgorithmDb} from '@/db/algorithms/init';
import {Algorithm} from '@/types/algorithms';
import {useAlgorithmDb} from '@/util/hooks/useAlgorithmDb';
import {useSsr} from '@/util/hooks/useSsr';
import {useEffect, useMemo, useState} from 'react';

export function useAlgorithmCatalog() {
	const [catalog] = useSsr<Algorithm[]>(ALGORITHM_CATALOG_KEY);
	const [loaded, setLoaded] = useState(() => typeof window !== 'undefined' && !!getAlgorithmDb());
	const [error, setError] = useState('');
	const [attempt, setAttempt] = useState(0);
	const initialDb = useMemo(
		() => (!loaded && catalog ? createDemoAlgorithmDb(catalog, []) : null),
		[catalog, loaded],
	);

	useAlgorithmDb();

	useEffect(() => {
		if (hasFreshAlgorithmData()) {
			setLoaded(true);
			return;
		}

		let cancelled = false;
		setError('');
		initAlgorithmData(catalog)
			.then(() => {
				if (!cancelled) setLoaded(true);
			})
			.catch((error) => {
				if (!cancelled && !getAlgorithmDb())
					setError(error.message || 'Could not load algorithms.');
			});
		return () => {
			cancelled = true;
		};
	}, [catalog, attempt]);

	return {
		db: loaded ? getAlgorithmDb() : initialDb,
		ssr: !!catalog,
		error,
		retry: () => setAttempt((current) => current + 1),
	};
}
