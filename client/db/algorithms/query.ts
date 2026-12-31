import {AlgorithmWithProgress, getAlgorithmDb} from '@/db/algorithms/init';
import {FetchOptions, RecordQuery} from '@/db/memory/query';
import {fetchRecords, fetchUniqueValuesByField} from '@/db/util';

export type FilterAlgorithmOptions = RecordQuery<AlgorithmWithProgress>;

export function fetchAlgorithmEventTypes(db = getAlgorithmDb()) {
	if (!db) return [];
	return fetchUniqueValuesByField(db, {}, 'event_type');
}

export function fetchAlgorithmTypes(
	options: FilterAlgorithmOptions = {},
	db = getAlgorithmDb(),
) {
	if (!db) return [];
	return fetchUniqueValuesByField(db, options, 'algo_type');
}

export function fetchAlgorithmCount() {
	const db = getAlgorithmDb();
	return db?.size ?? 0;
}

export function fetchAlgorithmById(id: string) {
	const db = getAlgorithmDb();
	return db?.get(id) ?? null;
}

export function fetchAlgorithms(
	options: FilterAlgorithmOptions = {},
	fetchOptions?: FetchOptions<AlgorithmWithProgress>,
) {
	const db = getAlgorithmDb();
	if (!db) return [];
	return fetchRecords(db, options, fetchOptions);
}
