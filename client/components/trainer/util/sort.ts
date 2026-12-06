import type {TrainerAlgorithmExtended} from '@/db/trainer/init';

const trainerNameCollator = new Intl.Collator('en', {numeric: true, sensitivity: 'base'});

export function compareTrainerAlgorithms(a: TrainerAlgorithmExtended, b: TrainerAlgorithmExtended) {
	return trainerNameCollator.compare(a.overrides?.name ?? a.name, b.overrides?.name ?? b.name);
}

const ALGO_TYPE_POPULARITY: Record<string, string[]> = {
	'222': ['CLL', 'OLL', 'EG1', 'EG2'],
	'333': [
		'PLL',
		'OLL',
		'CMLL',
		'COLL',
		'ZBLL-T',
		'ZBLL-U',
		'ZBLL-L',
		'ZBLL-H',
		'ZBLL-PI',
		'ZBLL-S',
		'ZBLL-AS',
		'ELL',
		'CLL',
	],
};

export function sortAlgoTypesByPopularity(eventType: string, algoTypes: string[]) {
	const ranking = ALGO_TYPE_POPULARITY[eventType] ?? [];
	const rank = (algoType: string) => {
		const index = ranking.indexOf(algoType);
		return index === -1 ? ranking.length : index;
	};
	return [...algoTypes].sort((a, b) => rank(a) - rank(b) || trainerNameCollator.compare(a, b));
}
