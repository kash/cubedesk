import {initAlgorithmData} from '@/components/algorithms/util/init';
import {getMe} from '@/components/store';
import {getAlgorithmDb} from '@/db/algorithms/init';
import {useEventListener} from '@/util/event_handler';
import {useEffect, useState} from 'react';

/**
 * Re-renders when algorithm data changes, and loads it if it hasn't been yet (signed in only)
 */
export function useAlgorithmDb() {
	const [changeCounter, setChangeCounter] = useState(0);
	useEventListener('algorithmDbUpdatedEvent', () => setChangeCounter(changeCounter + 1));

	useEffect(() => {
		if (getAlgorithmDb() || !getMe()) {
			return;
		}

		// The Algorithms page retries and shows its own error state
		initAlgorithmData().catch((error) => {
			console.error('Could not load algorithms', error);
		});
	}, []);

	return changeCounter;
}
