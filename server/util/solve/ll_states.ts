import {
	applyAlgorithm,
	BASE_LAYOUTS,
	BaseLayout,
	FACES,
	SOLVED_STATE,
} from '@/server/util/solve/turns';
import algorithms from '@/util/algorithms/algorithms';

type CasePattern = (state: readonly number[], layout: BaseLayout) => string;

interface LLCase {
	defaultSolution: string;
	noRotationSolution?: string;
}

const CANONICAL_LAYOUT = BASE_LAYOUTS[FACES.indexOf('D')];
const CASES: Record<string, {name: string}> = {...algorithms['3_oll'], ...algorithms['3_pll']};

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
