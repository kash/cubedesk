import {saveDemoTrainerSettings} from '@/db/persist/demo';
import {getTrainerDb, TrainerAlgorithmExtended} from '@/db/trainer/init';
import {emitEvent} from '@/util/event_handler';

export function updateTrainerDb(
	algo: TrainerAlgorithmExtended,
	input: Partial<TrainerAlgorithmExtended>,
) {
	const trainerDb = getTrainerDb();

	const updated = trainerDb?.update({
		...algo,
		...input,
	});

	if (updated?.demo_mode) saveDemoTrainerSettings(updated);

	emitEvent('trainerDbUpdatedEvent', algo);
}
