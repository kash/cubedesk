import {get444PllDiagram} from '@/components/trainer/util/pll444';
import Cube from 'cubejs';

export interface PllArrow {
	from: [number, number];
	to: [number, number];
	double: boolean;
}

export interface PllDiagram {
	colors: string[];
	arrows: PllArrow[];
}

interface CubeState {
	center: number[];
	cp: number[];
	ep: number[];
}

export const PLL_GRAY = '#3F464F';
export const PLL_HIGHLIGHT = 'rgba(var(--primary-color), 0.5)';
const AUFS = ['', 'U', 'U2', "U'"];
const ROTATIONS = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap((first) =>
	['', 'y', 'y2', "y'"].map((second) => `${first} ${second}`.trim()),
);

const CORNER_CELLS: [number, number][] = [
	[2, 2],
	[0, 2],
	[0, 0],
	[2, 0],
];
const EDGE_CELLS: [number, number][] = [
	[2, 1],
	[1, 2],
	[0, 1],
	[1, 0],
];

const STICKER_PIECES: Record<number, ['corner' | 'edge', number]> = {
	0: ['corner', 2],
	1: ['edge', 3],
	2: ['corner', 3],
	3: ['corner', 2],
	7: ['corner', 3],
	8: ['edge', 2],
	12: ['edge', 0],
	13: ['corner', 1],
	17: ['corner', 0],
	18: ['corner', 1],
	19: ['edge', 1],
	20: ['corner', 0],
};

function normalizeAlgorithm(alg: string) {
	return alg
		.replace(/[()[\]]/g, ' ')
		.replace(/[’`]/g, "'")
		.replace(/([UDLRFB])w/g, (_, face: string) => face.toLowerCase())
		.replace(/2'/g, '2')
		.trim();
}

function getCaseState(alg: string, auf: string): CubeState | null {
	let state: CubeState | null = null;
	for (const rotation of ROTATIONS) {
		const cube = new Cube().move(rotation);
		if (auf) cube.move(Cube.inverse(auf));
		cube.move(Cube.inverse(alg));
		const candidate: CubeState = cube.toJSON();
		if (candidate.center.every((center, index) => center === index)) {
			state = candidate;
			break;
		}
	}
	if (!state) return null;

	for (let i = 4; i < 8; i += 1) {
		if (state.cp[i] !== i) return null;
	}
	for (let i = 4; i < 12; i += 1) {
		if (state.ep[i] !== i) return null;
	}
	return state;
}

function getCycleLengths(permutation: number[]) {
	const lengths: number[] = [];
	const seen = new Set<number>();
	for (let start = 0; start < 4; start += 1) {
		let length = 0;
		for (let slot = start; !seen.has(slot); slot = permutation[slot]) {
			seen.add(slot);
			length += 1;
		}
		if (length > 1) lengths.push(length);
	}
	return lengths;
}

function getComplexity(state: CubeState) {
	const cycles = [...getCycleLengths(state.cp), ...getCycleLengths(state.ep)];
	return {
		moved: cycles.reduce((sum, length) => sum + length, 0),
		longest: Math.max(0, ...cycles),
	};
}

function isSimpler(a: CubeState, b: CubeState) {
	const first = getComplexity(a);
	const second = getComplexity(b);
	return (
		first.moved < second.moved ||
		(first.moved === second.moved && first.longest < second.longest)
	);
}

function getArrows(permutation: number[], cells: [number, number][]) {
	const arrows: PllArrow[] = [];
	for (let slot = 0; slot < 4; slot += 1) {
		const target = permutation[slot];
		if (target === slot) continue;

		const double = permutation[target] === slot;
		if (double && target < slot) continue;

		arrows.push({from: cells[slot], to: cells[target], double});
	}
	return arrows;
}

export function getPllDiagram(solution: string): PllDiagram | null {
	let best: CubeState | null = null;
	try {
		const alg = normalizeAlgorithm(solution);
		if (!alg) return null;

		for (const auf of AUFS) {
			const state = getCaseState(alg, auf);
			if (state && (!best || isSimpler(state, best))) {
				best = state;
			}
		}
	} catch {
		return null;
	}

	if (!best) return null;
	const state = best;

	const colors: string[] = [];
	for (let i = 0; i < 21; i += 1) {
		const piece = STICKER_PIECES[i];
		const moved = piece && (piece[0] === 'corner' ? state.cp : state.ep)[piece[1]] !== piece[1];
		colors.push(moved ? PLL_HIGHLIGHT : PLL_GRAY);
	}

	return {
		colors,
		arrows: [...getArrows(state.cp, CORNER_CELLS), ...getArrows(state.ep, EDGE_CELLS)],
	};
}

export function getTrainerPllDiagram(algo: {
	algo_type: string;
	event_type: string;
	solution?: string | null;
}) {
	if (!algo.solution) return null;
	if (algo.algo_type === 'PLL' && algo.event_type === '333') return getPllDiagram(algo.solution);
	if (algo.algo_type === 'Parity' && algo.event_type === '444')
		return get444PllDiagram(algo.solution);
	return null;
}
