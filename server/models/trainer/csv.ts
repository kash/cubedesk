import {parseCsvRecords} from '@/shared/csv';
import {
	algorithmWarnings,
	CatalogAlgorithm,
	catalogFields,
	MAX_CSV_BYTES,
	MAX_CSV_RECORDS,
	trainerAlgorithmSchema,
} from '@/shared/trainer/catalog';

export interface ImportIssue {
	row: number;
	message: string;
}

export function parseCsv(text: string): string[][] {
	if (Buffer.byteLength(text, 'utf8') > MAX_CSV_BYTES)
		throw new Error('CSV must be 5 MiB or smaller');
	return parseCsvRecords(text, MAX_CSV_RECORDS);
}

export function parseTrainerCsv(text: string) {
	const errors: ImportIssue[] = [],
		warnings: ImportIssue[] = [],
		algorithms: CatalogAlgorithm[] = [];
	let records: string[][];
	try {
		records = parseCsv(text);
	} catch (error) {
		return {algorithms, errors: [{row: 1, message: (error as Error).message}], warnings};
	}
	// cube_type is the column's name in exports from before it was renamed to event_type
	const headers = (records.shift() ?? [])
		.map((header) => header.trim())
		.map((header) => (header === 'cube_type' ? 'event_type' : header));
	if (!records.length) errors.push({row: 1, message: 'CSV must contain at least one algorithm'});
	if (new Set(headers).size !== headers.length)
		errors.push({row: 1, message: 'Duplicate column headers'});
	for (const required of ['id', 'name', 'event_type', 'algo_type']) {
		if (!headers.includes(required))
			errors.push({row: 1, message: `Missing column: ${required}`});
	}
	for (const header of headers) {
		if (![...catalogFields, 'pro_only', 'algo_type_id'].includes(header))
			errors.push({row: 1, message: `Unknown column: ${header}`});
	}
	if (errors.length) return {algorithms, errors, warnings};
	const ids = new Set<string>();
	for (const [index, cells] of records.entries()) {
		const row = index + 2;
		if (cells.length !== headers.length) {
			errors.push({row, message: 'Column count does not match header'});
			continue;
		}
		const raw: Record<string, unknown> = Object.fromEntries(
			headers.map((header, i) => [header, cells[i]]),
		);
		if (headers.includes('active')) {
			const value = String(raw.active).trim().toLowerCase();
			if (['checked', 'true', '1'].includes(value)) raw.active = true;
			else if (['', 'false', '0', 'unchecked'].includes(value)) raw.active = false;
		}
		for (const field of ['rotate', 'sort_order']) {
			if (headers.includes(field))
				raw[field] = String(raw[field]).trim() === '' ? 0 : Number(raw[field]);
		}
		const result = trainerAlgorithmSchema.safeParse(raw);
		if (!result.success) {
			for (const issue of result.error.issues)
				errors.push({row, message: `${issue.path.join('.')}: ${issue.message}`});
			continue;
		}
		if (ids.has(result.data.id)) {
			errors.push({row, message: `Duplicate ID: ${result.data.id}`});
			continue;
		}
		ids.add(result.data.id);
		algorithms.push(result.data);
		for (const message of algorithmWarnings(result.data))
			warnings.push({row, message: `${result.data.id}: ${message}`});
	}
	return {algorithms, errors, warnings};
}
