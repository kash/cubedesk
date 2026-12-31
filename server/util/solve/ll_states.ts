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
export const LAST_LAYER_CASE_KEYS = Object.keys(CASES);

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

const SUFFIXES = ['', '', '2', "'"];
const QUARTER_TURNS = [0, 1, 2, 1];

function axisBlocks(moves: string[], top: string) {
	const blocks: Record<string, number>[] = [];
	for (const move of moves) {
		const face = move[0];
		const opposite = FACES[(FACES.indexOf(face) + 3) % 6];
		let block = blocks[blocks.length - 1];
		if (!block || !(face in block || opposite in block)) {
			block = {};
			blocks.push(block);
		}
		const quarters = move.includes('2') ? 2 : move.includes("'") ? 3 : 1;
		const before = block[face] ?? 0;
		const total = (before + quarters) % 4;
		if (QUARTER_TURNS[total] !== QUARTER_TURNS[before] + QUARTER_TURNS[quarters]) return null;
		block[face] = total;
	}
	for (const edge of [0, -1]) {
		const block = blocks.at(edge);
		if (!block) break;
		delete block[top];
		if (!Object.keys(block).length) blocks.splice(edge, 1);
	}
	return blocks;
}

function movePatterns(moves: string[], top: string, base: string) {
	const blocks = axisBlocks(moves, top);
	if (!blocks?.length) return [];

	let variants = [{labels: [top, base], pattern: ''}];
	for (const block of blocks) {
		variants = variants.flatMap(({labels, pattern}) => {
			const rank = (face: string) =>
				labels.includes(face) ? labels.indexOf(face) : labels.length;
			const faces = Object.keys(block).sort(
				(a, b) => rank(a) - rank(b) || block[a] - block[b],
			);
			const tied =
				faces.length === 2 &&
				rank(faces[0]) === rank(faces[1]) &&
				block[faces[0]] === block[faces[1]];
			return (tied ? [faces, [...faces].reverse()] : [faces]).map((order) => {
				const next = [...labels];
				let text = pattern;
				for (const face of order) {
					if (!next.includes(face)) next.push(face);
					text += ` ${next.indexOf(face)}${SUFFIXES[block[face]]}`;
				}
				return {labels: next, pattern: text};
			});
		});
	}
	return variants.map(({pattern}) => pattern);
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
			try {
				for (const pattern of movePatterns(algorithmFaceTurns(algorithm), 'U', 'D')) {
					patterns.add(pattern);
				}
			} catch {
				continue;
			}
		}
		solutionPatterns.set(key, patterns);
	}
	return movePatterns(moves, FACES[layout.top], FACES[layout.base]).some((pattern) =>
		patterns.has(pattern),
	);
}
