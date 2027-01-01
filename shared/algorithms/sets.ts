import type {Algorithm} from '@/types/algorithms';

export const ALGORITHMS_PATH = '/algorithms';
export const ALGORITHM_SET_ROUTE = `${ALGORITHMS_PATH}/:eventType/:algoType`;
export const ALGORITHM_CASE_ROUTE = `${ALGORITHM_SET_ROUTE}/:caseId`;
export const ALGORITHM_DRILL_ROUTE = `${ALGORITHM_CASE_ROUTE}/drill`;

const EVENT_ORDER = ['333', '222', '444'];

const SET_ORDER: Record<string, string[]> = {
	'222': ['CLL', 'OLL', 'EG1', 'EG2'],
	'333': ['OLL', 'PLL', 'F2L', 'COLL', 'ZBLL', 'CMLL', 'ELL', 'CLL'],
};

const SET_DESCRIPTIONS: Record<string, string> = {
	'333/F2L': 'Pair corners and edges to solve the first two layers',
	'333/OLL': 'Orient the last layer',
	'333/PLL': 'Permute the last layer',
	'333/COLL': 'Solve the last layer corners while the edges stay oriented',
	'333/ZBLL': 'Solve the whole last layer in one look when the edges are oriented',
	'333/CMLL': 'Solve the last layer corners in Roux',
	'333/ELL': 'Solve the last layer edges when the corners are done',
	'333/CLL': 'Solve the last layer corners, ignoring the edges',
	'222/CLL': 'Solve the last layer in one look',
	'222/OLL': 'Orient the last layer for Ortega',
	'444/Reduction': 'Pair the last two edges and fix parity',
};

export const ZBLL_SET = 'ZBLL';

export const LEGACY_ZBLL_GROUPS: Record<string, string> = {
	'ZBLL-T': 'T',
	'ZBLL-U': 'U',
	'ZBLL-L': 'L',
	'ZBLL-H': 'H',
	'ZBLL-PI': 'Pi',
	'ZBLL-S': 'Sune',
	'ZBLL-AS': 'Anti Sune',
};

const setCollator = new Intl.Collator('en', {numeric: true, sensitivity: 'base'});

export interface AlgorithmSet {
	eventType: string;
	algoType: string;
	path: string;
	count: number;
}

export function getAlgorithmGroupAnchor(groupName: string) {
	return groupName
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
}

export function getAlgorithmPath(eventType: string, algoType: string) {
	return `${ALGORITHMS_PATH}/${encodeURIComponent(eventType)}/${encodeURIComponent(algoType)}`;
}

export function getAlgorithmCasePath(algo: Pick<Algorithm, 'event_type' | 'algo_type' | 'id'>) {
	return `${getAlgorithmPath(algo.event_type, algo.algo_type)}/${encodeURIComponent(algo.id)}`;
}

export function getAlgorithmSetDescription(eventType: string, algoType: string) {
	return SET_DESCRIPTIONS[`${eventType}/${algoType}`];
}

function rank(order: string[] | undefined, value: string) {
	const index = order?.indexOf(value) ?? -1;
	return index === -1 ? (order?.length ?? 0) : index;
}

export function compareAlgorithmSets(
	a: Pick<AlgorithmSet, 'eventType' | 'algoType'>,
	b: Pick<AlgorithmSet, 'eventType' | 'algoType'>,
) {
	return (
		rank(EVENT_ORDER, a.eventType) - rank(EVENT_ORDER, b.eventType) ||
		setCollator.compare(a.eventType, b.eventType) ||
		rank(SET_ORDER[a.eventType], a.algoType) - rank(SET_ORDER[b.eventType], b.algoType) ||
		setCollator.compare(a.algoType, b.algoType)
	);
}

export function getAlgorithmSets(algorithms: Pick<Algorithm, 'event_type' | 'algo_type'>[]) {
	const sets = new Map<string, AlgorithmSet>();
	for (const {event_type: eventType, algo_type: algoType} of algorithms) {
		const path = getAlgorithmPath(eventType, algoType);
		const set = sets.get(path) ?? {eventType, algoType, path, count: 0};
		set.count += 1;
		sets.set(path, set);
	}
	return Array.from(sets.values()).sort(compareAlgorithmSets);
}
