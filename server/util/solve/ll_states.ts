import {
	algorithmFaceTurns,
	applyAlgorithm,
	BASE_LAYOUTS,
	BaseLayout,
	FACES,
	selectStickers,
	SOLVED_STATE,
} from '@/server/util/solve/turns';
import {getPopularSolutions} from '@/shared/algorithms/popular-solutions';
import algorithms from '@/util/algorithms/algorithms';
import {processSmartTurns} from '@/util/smart_scramble';

type CasePattern = (state: readonly number[], layout: BaseLayout) => string;

interface LLCase {
	defaultSolution: string;
	noRotationSolution?: string;
}

const CANONICAL_LAYOUT = BASE_LAYOUTS[FACES.indexOf('D')];
const ZBLL_SETS = ['t', 'u', 'l', 'h', 'pi', 's', 'as'] as const;
const DIAGRAM_CASES: Record<string, {name: string; colors: string}> = Object.assign(
	{},
	algorithms['3_cmll'],
	...ZBLL_SETS.map((set) => algorithms[`3_zbll_${set}`]),
);
const CASES: Record<string, LLCase & {name: string}> = {
	...algorithms['3_oll'],
	...algorithms['3_pll'],
};

export function getLastLayerCaseName(key: string | undefined) {
	if (!key) return null;
	const name = (CASES[key] ?? DIAGRAM_CASES[key])?.name ?? null;
	const set = /^333_zbll-([a-z]+)_/.exec(key)?.[1];
	if (!set || !name) return name;
	return (set === 'pi' ? 'Pi' : set.toUpperCase()) + ' ' + name;
}

const clamp = (value: number) => Math.max(-1, Math.min(1, value));
const DIAGRAM = [-2, -1, 0, 1, 2].flatMap((z) =>
	[-2, -1, 0, 1, 2].flatMap((x) =>
		selectStickers(
			(position, normal) =>
				Math.abs(x * z) < 4 &&
				position[1] === 1 &&
				position[0] === clamp(x) &&
				position[2] === clamp(z) &&
				normal[0] === x - clamp(x) &&
				normal[2] === z - clamp(z),
		),
	),
);
const DIAGRAM_CORNERS = [0, 2, 3, 4, 6, 7, 13, 14, 16, 17, 18, 20];

export function getDiagramStates(key: string) {
	const cells = DIAGRAM_CASES[key].colors.split(',');
	const corners = DIAGRAM_CORNERS.map((cell) => cells[cell]);
	const top = corners.find((color) => corners.filter((other) => other === color).length > 2);
	const state: number[] = new Array(SOLVED_STATE.length).fill(-1);
	cells.forEach((color, i) => {
		state[DIAGRAM[i]] =
			color === top ? CANONICAL_LAYOUT.top : cells.indexOf(color) + FACES.length;
	});
	return ['', 'U', 'U2', "U'"].map((turn) => applyAlgorithm(state, turn));
}

let ollCases: Map<string, string> | null = null;
let pllCases: Map<string, string> | null = null;

function ollPattern(state: readonly number[], layout: BaseLayout) {
	return layout.lastLayer.map((index) => (state[index] === layout.top ? '1' : '0')).join('');
}

function pllPattern(state: readonly number[], layout: BaseLayout) {
	const colors: number[] = [];
	return layout.lastLayerSides
		.map((index) => {
			if (!colors.includes(state[index])) colors.push(state[index]);
			return colors.indexOf(state[index]);
		})
		.join('');
}

function buildCases(cases: Record<string, LLCase>, pattern: CasePattern) {
	const output = new Map<string, string>();

	for (const [key, llCase] of Object.entries(cases)) {
		let state: number[];
		try {
			state = applyAlgorithm(
				SOLVED_STATE,
				llCase.noRotationSolution || llCase.defaultSolution,
				true,
			);
		} catch {
			continue;
		}

		for (let i = 0; i < 4; i += 1) {
			state = applyAlgorithm(state, 'U');
			const casePattern = pattern(state, CANONICAL_LAYOUT);
			if (!output.has(casePattern)) output.set(casePattern, key);
		}
	}

	return output;
}

function zbllPattern(state: readonly number[], layout: BaseLayout) {
	const colors: number[] = [];
	return layout.lastLayer
		.map((index) => {
			if (state[index] === layout.top) return 'T';
			if (!colors.includes(state[index])) colors.push(state[index]);
			return colors.indexOf(state[index]);
		})
		.join('');
}

let zbllCases: Map<string, string> | null = null;

export function getZbllCaseKey(state: readonly number[], layout: BaseLayout) {
	if (!zbllCases) {
		zbllCases = new Map();
		for (const set of ZBLL_SETS) {
			for (const key of Object.keys(algorithms[`3_zbll_${set}`])) {
				for (const turned of getDiagramStates(key)) {
					const pattern = zbllPattern(turned, CANONICAL_LAYOUT);
					if (!zbllCases.has(pattern)) zbllCases.set(pattern, key);
				}
			}
		}
	}
	return zbllCases.get(zbllPattern(state, layout));
}

export function initLLStates() {
	ollCases ??= buildCases(algorithms['3_oll'], ollPattern);
	pllCases ??= buildCases(algorithms['3_pll'], pllPattern);
}

export function getOllCaseKey(state: readonly number[], layout: BaseLayout) {
	initLLStates();
	return ollCases?.get(ollPattern(state, layout));
}

export function getPllCaseKey(state: readonly number[], layout: BaseLayout) {
	initLLStates();
	return pllCases?.get(pllPattern(state, layout));
}

function movePattern(moves: string[], top: string, base: string) {
	const faces = [top, base];
	return moves
		.map((move) => {
			const face = move[0];
			if (!faces.includes(face)) faces.push(face);
			return faces.indexOf(face) + move.slice(1);
		})
		.join(' ');
}

const solutionPatterns = new Map<string, Set<string>>();

export function matchesLastLayerSolution(key: string, moves: string[], layout: BaseLayout) {
	let patterns = solutionPatterns.get(key);
	if (!patterns) {
		const entry = CASES[key];
		const solution = entry.noRotationSolution || entry.defaultSolution;
		const popular = getPopularSolutions({
			event_type: '333',
			algo_type: key.startsWith('333_oll_') ? 'OLL' : 'PLL',
			solution,
		});
		patterns = new Set();
		for (const algorithm of [solution, ...popular]) {
			const turns = processSmartTurns(algorithmFaceTurns(algorithm));
			patterns.add(movePattern(turns, 'U', 'D'));
		}
		solutionPatterns.set(key, patterns);
	}
	return patterns.has(movePattern(moves, FACES[layout.top], FACES[layout.base]));
}
