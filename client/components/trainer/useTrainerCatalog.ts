import {TRAINER_CATALOG_KEY} from '@/components/trainer/trainer-data';
import {hasFreshTrainerData, initTrainerData} from '@/components/trainer/util/init';
import {createDemoTrainerDb, getTrainerDb} from '@/db/trainer/init';
import {TrainerAlgorithm} from '@/types/trainer';
import {useSsr} from '@/util/hooks/useSsr';
import {useTrainerDb} from '@/util/hooks/useTrainerDb';
import {useEffect, useMemo, useState} from 'react';

export function useTrainerCatalog() {
	const [catalog] = useSsr<TrainerAlgorithm[]>(TRAINER_CATALOG_KEY);
	const [loaded, setLoaded] = useState(() => typeof window !== 'undefined' && !!getTrainerDb());
	const [error, setError] = useState('');
	const [attempt, setAttempt] = useState(0);
	const initialDb = useMemo(
		() => (!loaded && catalog ? createDemoTrainerDb(catalog, []) : null),
		[catalog, loaded],
	);

	useTrainerDb();

	useEffect(() => {
		if (hasFreshTrainerData()) {
			setLoaded(true);
			return;
		}

		let cancelled = false;
		setError('');
		initTrainerData(catalog)
			.then(() => {
				if (!cancelled) setLoaded(true);
			})
			.catch((error) => {
				if (!cancelled && !getTrainerDb())
					setError(error.message || 'Could not load trainer algorithms.');
			});
		return () => {
			cancelled = true;
		};
	}, [catalog, attempt]);

	return {
		db: loaded ? getTrainerDb() : initialDb,
		ssr: !!catalog,
		error,
		retry: () => setAttempt((current) => current + 1),
	};
}
