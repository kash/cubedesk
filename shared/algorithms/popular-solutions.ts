import {getLastLayerCaseKey, LastLayerSet} from '@/shared/algorithms/last-layer';

export const POPULAR_PLL_SOLUTIONS: Record<string, string[]> = {
	Aa: ["x R' U R' D2 R U' R' D2 R2 x'", "x L2 D2 L' U' L D2 L' U L' x'"],
	Ab: ["x R2' D2 R U R' D2 R U' R x'", "x' R U' R D2 R' U R D2 R2 x"],
	E: [
		"x' L' U L D' L' U' L D L' U' L D' L' U L D x",
		"R2 U R' U' y R U R' U' R U R' U' R U R' y' R U' R2",
	],
	F: ["R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R", "R' U R U' R2 F' U' F U R F R' F' R2"],
	Ga: ["R2 U R' U R' U' R U' R2 U' D R' U R D'", "R2 u R' U R' U' R u' R2 F' U F"],
	Gb: ["R' U' R U D' R2 U R' U R U' R U' R2 D", "F' U' F R2 u R' U R U' R u' R2"],
	Gc: ["R2 U' R U' R U R' U R2 U D' R U' R' D", "R2 u' R U' R U R' u R2 f R' f'"],
	Gd: ["R U R' U' D R2 U' R U' R' U R' U R2 D'", "f R f' R2 u' R U' R' U R' u R2"],
	H: ['M2 U M2 U2 M2 U M2', "M2 U' M2 U2 M2 U' M2", 'R2 U2 R U2 R2 U2 R2 U2 R U2 R2'],
	Ja: [
		"x R2 F R F' R U2 r' U r U2 x'",
		"L' U' L F L' U' L U L F' L2 U L",
		"R' U L' U2 R U' R' U2 R L",
	],
	Jb: ["R U R' F' R U R' U' R' F R2 U' R'", "R U2 R' U' R U2 L' U R' U' L"],
	Na: [
		"R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'",
		"L U' R U2 L' U R' L U' R U2 L' U R'",
	],
	Nb: ["R' U R U' R' F' U' F R U R' F R' F' R U' R", "r' D' F r U' r' F' D r2 U r' U' r' F r F'"],
	Ra: ["R U' R' U' R U R D R' U' R D' R' U2 R'", "R U R' F' R U2 R' U2 R' F R U R U2 R'"],
	Rb: ["R2 F R U R U' R' F' R U2 R' U2 R", "R' U2 R U2 R' F R U R' U' R' F' R2"],
	T: ["R U R' U' R' F R2 U' R' U' R U R' F'", "R U R' U' R' F R2 U' R' U F' L' U L"],
	Ua: ["M2 U M U2 M' U M2", "R U' R U R U R U' R' U' R2", "R2 U' R' U' R U R U R U' R"],
	Ub: ["M2 U' M U2 M' U' M2", "R2 U R U R' U' R' U' R' U R'", "R' U R' U' R' U' R' U R U R2"],
	V: ["R' U R' U' y R' F' R2 U' R' U R' F R F", "R' U R U' R' f' U' R U2 R' U' R U' R' f R"],
	Y: ["F R U' R' U' R U R' F' R U R' U' R' F R F'", "F R' F R2 U' R' U' R U R' F' R U R' U' F'"],
	Z: ["M' U M2 U M2 U M' U2 M2", "M2 U M2 U M' U2 M2 U2 M'"],
};

export const POPULAR_OLL_SOLUTIONS: Record<string, string[]> = {
	'1': ["R U2 R2 F R F' U2 R' F R F'", "R U B' R B R2 U' R' F R F'"],
	'2': ["r U r' U2 r U2 R' U2 R U' r'", "F R U R' U' F' f R U R' U' f'"],
	'3': ["r' R2 U R' U r U2 r' U M'", "f R U R' U' f' U' F R U R' U' F'"],
	'4': ["M U' r U2 r' U' R U' R' M'", "f R U R' U' f' U F R U R' U' F'"],
	'5': ["r' U2 R U R' U r", "l' U2 L U L' U l"],
	'6': ["r U2 R' U' R U' r'", "l U2 L' U' L U' l'"],
	'7': ["r U R' U R U2 r'", "L' U2 L U2 L F' L' F"],
	'8': ["l' U' L U' L' U2 l", "R U2 R' U2 R' F R F'"],
	'9': ["R U R' U' R' F R2 U R' U' F'", "R' U' R U' R' U R' F R F' U R"],
	'10': ["R U R' U R' F R F' R U2 R'", "R U R' y R' F R U' R' F' R"],
	'11': ["r U R' U R' F R F' R U2 r'", "M R U R' U R U2 R' U M'"],
	'12': ["M' R' U' R U' R' U2 R U' M", "F R U R' U' F' U F R U R' U' F'"],
	'13': ["F U R U' R2 F' R U R U' R'", "r U' r' U' r U r' F' U F"],
	'14': ["R' F R U R' F' R F U' F'", "R' F R U R' F' R y' R U' R'"],
	'15': ["r' U' r R' U' R U r' U r", "l' U' l L' U' L U l' U l"],
	'16': ["r U r' R U R' U' r U' r'", "R' F R U R' U' F' R U' R' U2 R"],
	'17': ["F R' F' R2 r' U R U' R' U' M'", "R U R' U R' F R F' U2 R' F R F'"],
	'18': ["r U R' U R U2 r2 U' R U' R' U2 r", "R U2 R2 F R F' U2 M' U R U' r'"],
	'19': ["r' R U R U R' U' M' R' F R F'", "M U R U R' U' M' R' F R F'"],
	'20': ["r U R' U' M2 U R U' R' U' M'", "M U R U R' U' M2 U R U' r'"],
	'21': ["R U2 R' U' R U R' U' R U' R'", "R U R' U R U' R' U R U2 R'"],
	'22': ["R U2 R2 U' R2 U' R2 U2 R", "f R U R' U' f' F R U R' U' F'"],
	'23': ["R2 D' R U2 R' D R U2 R", "R2 D R' U2 R D' R' U2 R'"],
	'24': ["r U R' U' r' F R F'", "L F R' F' L' F R F'"],
	'25': ["F' r U R' U' r' F R", "R U2 R D R' U2 R D' R2"],
	'26': ["R U2 R' U' R U' R'", "L' U' L U' L' U2 L"],
	'27': ["R U R' U R U2 R'", "L' U2 L U L' U L"],
	'28': ["r U R' U' r' R U R U' R'", "M' U M U2 M' U M"],
	'29': ["R U R' U' R U' R' F' U' F R U R'", "r2 D' r U r' D r2 U' r' U' r"],
	'30': ["F R' F R2 U' R' U' R U R' F2", "r' D' r U' r' D r2 U' r' U r U r'"],
	'31': ["R' U' F U R U' R' F' R", "S' L' U' L U L F' L' f"],
	'32': ["L U F' U' L' U L F L'", "S R U R' U' R' F R f'"],
	'33': ["R U R' U' R' F R F'", "F R U' R' U R U R' F'"],
	'34': ["R U R2 U' R' F R U R U' F'", "R U R' U' B' R' F R F' B"],
	'35': ["R U2 R2 F R F' R U2 R'", "f R U R' U' f' R U R' U R U2 R'"],
	'36': ["L' U' L U' L' U L U L F' L' F", "R' U' R U' R' U R U l U' R' U x"],
	'37': ["F R' F' R U R U' R'", "F R U' R' U' R U R' F'"],
	'38': ["R U R' U R U' R' U' R' F R F'"],
	'39': ["L F' L' U' L U F U' L'", "R U R' F' U' F U R U2 R'"],
	'40': ["R' F R U R' U' F' U R"],
	'41': ["R U R' U R U2 R' F R U R' U' F'", "R U' R' U2 R U y R U' R' U' F'"],
	'42': ["R' U' R U' R' U2 R F R U R' U' F'", "R' F R F' R' F R F' R U R' U' R U R'"],
	'43': ["F' U' L' U L F", "R' U' F' U F R"],
	'44': ["F U R U' R' F'", "f R U R' U' f'"],
	'45': ["F R U R' U' F'", "F' L' U' L U F"],
	'46': ["R' U' R' F R F' U R"],
	'47': ["F' L' U' L U L' U' L U F", "R' U' R' F R F' R' F R F' U R"],
	'48': ["F R U R' U' R U R' U' F'", "R U2 R' U' R U R' U2 R' F R F'"],
	'49': ["r U' r2 U r2 U r2 U' r", "R B' R2 F R2 B R2 F' R"],
	'50': ["r' U r2 U' r2 U' r2 U r'", "R' F R2 B' R2 F' R2 B R'"],
	'51': ["F U R U' R' U R U' R' F'", "f R U R' U' R U R' U' f'"],
	'52': ["R U R' U R U' B U' B' R'", "R' F' U' F U' R U R' U R"],
	'53': ["l' U2 L U L' U' L U L' U l", "r' U' R U' R' U R U' R' U2 r"],
	'54': ["r U2 R' U' R U R' U' R U' r'", "r U R' U R U' R' U R U2 r'"],
	'55': ["R U2 R2 U' R U' R' U2 F R F'", "R' F R U R U' R2 F' R2 U' R' U R U R'"],
	'56': ["r U r' U R U' R' U R U' R' r U' r'", "F R U R' U' R F' r U R' U' r'"],
	'57': ["R U R' U' M' U R U' r'", "M' U M' U M' U2 M U M U M U2"],
};

const POPULAR_SETS = {
	OLL: POPULAR_OLL_SOLUTIONS,
	PLL: POPULAR_PLL_SOLUTIONS,
} satisfies Record<LastLayerSet, Record<string, string[]>>;

let popularByCase: Map<string, string[]> | null = null;
const popularBySolution = new Map<string, string[]>();

function getPopularIndex() {
	if (!popularByCase) {
		popularByCase = new Map();
		for (const [set, cases] of Object.entries(POPULAR_SETS) as [
			LastLayerSet,
			Record<string, string[]>,
		][]) {
			for (const solutions of Object.values(cases)) {
				const key = getLastLayerCaseKey(set, solutions[0]);
				if (key) popularByCase.set(key, solutions);
			}
		}
	}
	return popularByCase;
}

function isPopularSet(value: string): value is LastLayerSet {
	return Object.hasOwn(POPULAR_SETS, value);
}

export function getPopularSolutions(algo: {
	event_type: string;
	algo_type: string;
	solution?: string | null;
}): string[] {
	const solution = algo.solution?.split('\n').find((line) => line.trim());
	if (algo.event_type !== '333' || !isPopularSet(algo.algo_type) || !solution) return [];

	const cacheKey = `${algo.algo_type}:${solution}`;
	const cached = popularBySolution.get(cacheKey);
	if (cached) return cached;

	const caseKey = getLastLayerCaseKey(algo.algo_type, solution);
	const popular = (caseKey && getPopularIndex().get(caseKey)) || [];
	popularBySolution.set(cacheKey, popular);
	return popular;
}
