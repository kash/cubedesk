import type {AlgorithmWithProgress} from '@/db/algorithms/init';

const algorithmNameCollator = new Intl.Collator('en', {numeric: true, sensitivity: 'base'});

export function compareAlgorithms(a: AlgorithmWithProgress, b: AlgorithmWithProgress) {
	return (
		(a.sort_order ?? 0) - (b.sort_order ?? 0) ||
		algorithmNameCollator.compare(a.overrides?.name ?? a.name, b.overrides?.name ?? b.name)
	);
}
