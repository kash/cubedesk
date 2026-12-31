import {
	algorithmFaceTurns,
	applyAlgorithm,
	BASE_LAYOUTS,
	BaseLayout,
	FACES,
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
const CASES: Record<string, LLCase & {name: string}> = {
	...algorithms['3_oll'],
	...algorithms['3_pll'],
};

export function getLastLayerCaseName(key: string | undefined) {
	return key ? (CASES[key]?.name ?? null) : null;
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
