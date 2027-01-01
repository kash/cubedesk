import type {CatalogAlgorithm} from '@/shared/algorithms/catalog';

function csvCell(value: string | number | boolean) {
	const text = String(value);
	return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toAlgorithmCsv(rows: CatalogAlgorithm[]) {
	const fields = Object.keys(rows[0]) as (keyof CatalogAlgorithm)[];
	return [
		fields.join(','),
		...rows.map((row) => fields.map((f) => csvCell(row[f])).join(',')),
	].join('\n');
}
