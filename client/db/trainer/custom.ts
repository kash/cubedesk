import {getTrainerDb, TrainerAlgorithmExtended} from '@/db/trainer/init';
import {CustomTrainerInput} from '@/types/trainer';
import {emitEvent} from '@/util/event_handler';
import {trpc} from '@/util/trpc';

export async function updateCustomTrainerDb(id: string, input: CustomTrainerInput) {
	const updated = await trpc.customTrainer.update.mutate({
		id,
		data: input,
	});

	const trainerDb = getTrainerDb();
	const trainer = trainerDb?.get(id);

	const algo = {
		...trainer,
		...input,
	};

	trainerDb?.update(algo as TrainerAlgorithmExtended);
	emitEvent('trainerDbUpdatedEvent', algo);

	return updated;
}

export async function createCustomTrainerDb(trainer: CustomTrainerInput) {
	emitEvent('trainerDbUpdatedEvent', trainer);

	const newTrainer = await trpc.customTrainer.create.mutate(trainer);

	getTrainerDb()?.insert({
		...newTrainer,
		learning_state: 'not_started',
		user_solutions: [],
	} as unknown as TrainerAlgorithmExtended);

	emitEvent('trainerDbUpdatedEvent', trainer);
}

export async function deleteCustomTrainer(id: string) {
	await trpc.customTrainer.delete.mutate({
		id,
	});

	const trainer = getTrainerDb()?.remove(id);

	if (trainer) {
		emitEvent('trainerDbUpdatedEvent', trainer);
	}
}
