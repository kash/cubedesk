import {AlgorithmWithProgress, getAlgorithmDb} from '@/db/algorithms/init';
import {saveDemoAlgorithmSettings} from '@/db/persist/demo';
import {emitEvent} from '@/util/event_handler';

export function updateAlgorithmDb(
	algo: AlgorithmWithProgress,
	input: Partial<AlgorithmWithProgress>,
) {
	const algorithmDb = getAlgorithmDb();

	const updated = algorithmDb?.update({
		...algo,
		...input,
	});

	if (updated?.demo_mode) saveDemoAlgorithmSettings(updated);

	emitEvent('algorithmDbUpdatedEvent', algo);
}
