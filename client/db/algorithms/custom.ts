import {AlgorithmWithProgress, getAlgorithmDb} from '@/db/algorithms/init';
import {CustomAlgorithmInput} from '@/types/algorithms';
import {emitEvent} from '@/util/event_handler';
import {trpc} from '@/util/trpc';

export async function updateCustomAlgorithmDb(id: string, input: CustomAlgorithmInput) {
	const updated = await trpc.customAlgorithm.update.mutate({
		id,
		data: input,
	});

	const algorithmDb = getAlgorithmDb();
	const algorithm = algorithmDb?.get(id);

	const algo = {
		...algorithm,
		...input,
	};

	algorithmDb?.update(algo as AlgorithmWithProgress);
	emitEvent('algorithmDbUpdatedEvent', algo);

	return updated;
}

export async function createCustomAlgorithmDb(algorithm: CustomAlgorithmInput) {
	emitEvent('algorithmDbUpdatedEvent', algorithm);

	const newAlgorithm = await trpc.customAlgorithm.create.mutate(algorithm);

	getAlgorithmDb()?.insert({
		...newAlgorithm,
		learning_state: 'not_started',
		user_solutions: [],
	} as unknown as AlgorithmWithProgress);

	emitEvent('algorithmDbUpdatedEvent', algorithm);
}

export async function deleteCustomAlgorithm(id: string) {
	await trpc.customAlgorithm.delete.mutate({
		id,
	});

	const algorithm = getAlgorithmDb()?.remove(id);

	if (algorithm) {
		emitEvent('algorithmDbUpdatedEvent', algorithm);
	}
}
