import type {TrainerAlgorithm} from '@/types/trainer';

export function getTrainerPath(eventType: string, algoType: string) {
	return `/trainer/${encodeURIComponent(eventType)}/${encodeURIComponent(algoType)}`;
}

export function getTrainerSets(algorithms: Pick<TrainerAlgorithm, 'event_type' | 'algo_type'>[]) {
	const sets = new Map<string, {eventType: string; algoType: string; path: string}>();
	for (const {event_type: eventType, algo_type: algoType} of algorithms) {
		const path = getTrainerPath(eventType, algoType);
		if (!sets.has(path)) sets.set(path, {eventType, algoType, path});
	}
	return Array.from(sets.values());
}
