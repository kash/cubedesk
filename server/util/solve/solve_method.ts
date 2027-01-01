import type {Solve} from '@/generated/prisma/client';
import type {
	SmartSolveStats,
	SolveMethod,
	SolveMethodStep,
	SolverMove,
	SolveStepSummary,
} from '@/types/solve';
import {logger} from '@/server/services/logger';
import {
	getLastLayerCaseName,
	getOllCaseKey,
	getPllCaseKey,
	getZbllCaseKey,
	matchesLastLayerSolution,
} from '@/server/util/solve/ll_states';
import {findRouxSolve} from '@/server/util/solve/roux';
import {
	applyFaceTurn,
	BASE_LAYOUTS,
	BaseLayout,
	FACES,
	FaceTurn,
	isSolved,
	parseFaceTurn,
	SOLVED_STATE,
} from '@/server/util/solve/turns';
import {findZZSolve} from '@/server/util/solve/zz';
import {
	decodeSmartTurns,
	encodeSmartTurns,
	RecordedSmartTurn,
	SMART_PAUSE_MS,
} from '@/shared/smart_turns';
import {isTwo, processSmartTurns, reverseScramble} from '@/util/smart_scramble';

const SLOT_STEPS = ['f2l_1', 'f2l_2', 'f2l_3', 'f2l_4'] as const;
const METHOD_HISTORY_SHARE = 0.5;

export interface SolveStepData {
	index: number;
	parentName: string | null;
	skipped: boolean;
	turns: string[];
	recognitionTime: number;
	executionTime: number;
	tps: number;
	turnsString: string;
	turnCount: number;
	quarterTurnCount: number;
	startTurnIndex: number;
	endTurnIndex: number;
	time: number;
	slot: string | null;
	block: string | null;
	ollCaseKey?: string;
	pllCaseKey?: string;
	caseKey?: string;
}

export interface SolveStepAnalysis {
	method: SolveMethod;
	shapes: SolveMethod[];
	settled: boolean;
	crossFace: string;
	orientation: string | null;
	moves: SolverMove[] | null;
	steps: Record<string, SolveStepData>;
}

interface StepExtras {
	skipped?: boolean;
	slot?: string;
	block?: string;
	ollCaseKey?: string;
	pllCaseKey?: string;
	caseKey?: string;
}

function countQuarterTurns(turns: string[]) {
	return turns.reduce((count, turn) => count + (isTwo(turn) ? 2 : 1), 0);
}

function parseFaceTurns(turns: string[]) {
	const output: FaceTurn[] = [];
	for (const turn of turns) {
		const faceTurn = parseFaceTurn(turn);
		if (!faceTurn) return null;
		output.push(faceTurn);
	}
	return output;
}

function getStartState(solution: FaceTurn[]) {
	return solution.reduceRight(
		(state, turn) => applyFaceTurn(state, turn, true),
		[...SOLVED_STATE],
	);
}

function findBase(states: number[][], faceTurns: FaceTurn[]) {
	const lastFace = faceTurns[faceTurns.length - 1].face;
	let finalRun = faceTurns.length - 1;
	while (finalRun > 0 && faceTurns[finalRun - 1].face === lastFace) finalRun -= 1;

	let best: {layout: BaseLayout; cross: number; f2l: number; rank: number} | null = null;

	for (const layout of BASE_LAYOUTS) {
		const cross = states.findIndex((state) => isSolved(state, layout.cross));
		const f2l = states.findIndex((state) => isSolved(state, layout.firstTwoLayers));
		const rank = Math.min(f2l, finalRun);
		if (!best || rank < best.rank || (rank === best.rank && cross < best.cross)) {
			best = {layout, cross, f2l, rank};
		}
	}

	return best!;
}

function getSlotEnds(states: number[][], layout: BaseLayout, cross: number, f2l: number) {
	const slots = layout.slots
		.map((slot) => {
			let end = cross;
			while (
				end < f2l &&
				!(isSolved(states[end], layout.cross) && isSolved(states[end], slot.stickers))
			) {
				end += 1;
			}
			return {name: slot.name, end};
		})
		.sort((a, b) => a.end - b.end);
	slots[slots.length - 1].end = f2l;
	return slots;
}

function reconstructSolve(turns: RecordedSmartTurn[]) {
	const faceTurns = parseFaceTurns(turns.map(({turn}) => turn));
	if (!faceTurns?.length) return null;

	const states = [getStartState(faceTurns)];
	for (const turn of faceTurns) {
		states.push(applyFaceTurn(states[states.length - 1], turn));
	}

	const {layout, cross, f2l} = findBase(states, faceTurns);
	const ollEnd = states.findIndex(
		(state, i) =>
			i >= f2l && isSolved(state, layout.firstTwoLayers) && isSolved(state, layout.topFace),
	);
	const pllSkipped = faceTurns.slice(ollEnd).every(({face}) => face === layout.top);

	return {
		turns,
		states,
		faceTurns,
		layout,
		cross,
		f2l,
		oll: {
			from: f2l,
			to: ollEnd,
			key: ollEnd > f2l ? getOllCaseKey(states[f2l], layout) : undefined,
		},
		pll: {
			from: ollEnd,
			to: turns.length,
			key: pllSkipped ? undefined : getPllCaseKey(states[ollEnd], layout),
			skipped: pllSkipped,
		},
	};
}

type ReconstructedSolve = NonNullable<ReturnType<typeof reconstructSolve>>;

function getExecutionFlow(solve: ReconstructedSolve, from: number, to: number) {
	const {turns, faceTurns, states, layout} = solve;
	const gap = (i: number) => turns[i].completedAt - turns[i - 1].completedAt;

	const strides: number[] = [];
	let moves = 0;
	for (let i = from + 1; i < to; i++) {
		if (faceTurns[i].face % 3 === faceTurns[i - 1].face % 3) continue;
		moves++;
		if (gap(i) > 0) strides.push(gap(i));
	}
	if (strides.length < 4 || strides.length * 2 < moves) return null;

	strides.sort((a, b) => a - b);
	const middle = Math.floor(strides.length / 2);
	const pace = strides.length % 2 ? strides[middle] : (strides[middle - 1] + strides[middle]) / 2;

	const hesitations: {at: number; resume: number; ms: number}[] = [];
	let last = from;
	for (let i = from + 1; i < to; i++) {
		if (faceTurns[i].face === layout.top && isSolved(states[i], layout.firstTwoLayers)) {
			continue;
		}
		let resume = i;
		for (let j = last + 1; j < i; j++) {
			if (gap(j) > gap(resume)) resume = j;
		}
		const excess = turns[i].completedAt - turns[last].completedAt - (i - last - 1) * pace;
		hesitations.push({at: i, resume, ms: Math.max(gap(resume), excess)});
		last = i;
	}

	const longest = Math.max(0, ...hesitations.map(({ms}) => ms));
	return {
		hesitations,
		continuous: longest <= Math.max(SMART_PAUSE_MS / 2, 2 * pace),
		recognitionGap: Math.max(SMART_PAUSE_MS, 3 * pace),
	};
}

function getAlgorithmStepCases(solve: ReconstructedSolve, step: 'oll' | 'pll') {
	const {states, faceTurns, layout, turns} = solve;
	const {key, from, to} = solve[step];
	if (!key) return [];

	const initial = {key, from, to};
	let start = from;
	let end = to;
	while (start < end && faceTurns[start].face === layout.top) start++;
	while (end > start && faceTurns[end - 1].face === layout.top) end--;

	const isKnownSolution = (caseKey: string, index: number) =>
		matchesLastLayerSolution(
			caseKey,
			turns.slice(index, end).map(({turn}) => turn),
			layout,
		);
	const flow = getExecutionFlow(solve, start, end);
	if (flow?.continuous) return [{...initial, learned: true}];

	const getCaseKey = step === 'oll' ? getOllCaseKey : getPllCaseKey;
	const required = step === 'oll' ? layout.topEdges : layout.topFace;
	const pauses = flow?.hesitations.filter(({ms}) => ms >= flow.recognitionGap).reverse() ?? [];
	for (const {at, resume} of pauses) {
		const state = states[at];
		if (!isSolved(state, layout.firstTwoLayers) || !isSolved(state, required)) continue;
		const next = getCaseKey(state, layout);
		if (!next || next === key) continue;
		if (!getExecutionFlow(solve, at, end)?.continuous && !isKnownSolution(next, at)) break;
		return [
			{...initial, learned: false},
			{key: next, from: resume, to, learned: true},
		];
	}
	return [{...initial, learned: isKnownSolution(key, start) ? true : null}];
}

export function getAlgorithmCaseStates(key: string, recording: string) {
	const solve = reconstructSolve(decodeSmartTurns(recording));
	if (!solve) return [];
	if (solve.oll.key === key) return getAlgorithmStepCases(solve, 'oll');
	if (solve.pll.key === key) return getAlgorithmStepCases(solve, 'pll');
	return [];
}

export function analyzeSolveSteps(
	turns: RecordedSmartTurn[],
	usual: SolveMethod | null = null,
	chosen: SolveMethod | null = null,
): SolveStepAnalysis | null {
	const solve = reconstructSolve(turns);
	if (!solve) return null;
	const {states, faceTurns, layout, cross, f2l, oll, pll} = solve;
	const roux = findRouxSolve(
		states,
		faceTurns,
		turns.map(({completedAt}) => completedAt),
	);
	const blocksFirst = !roux.lineHeld;
	const rouxSettled = blocksFirst && roux.corners < Math.min(f2l, roux.finalRun);
	const zz = rouxSettled ? null : findZZSolve(states, layout, f2l);
	const shapes: SolveMethod[] = [];
	if (blocksFirst) shapes.push('roux');
	if (zz) shapes.push('zz');
	const picked = chosen === 'cfop' || (chosen && shapes.includes(chosen)) ? chosen : null;
	const method: SolveMethod =
		picked ??
		(rouxSettled || (blocksFirst && usual === 'roux')
			? 'roux'
			: zz && usual === 'zz'
				? 'zz'
				: 'cfop');
	const notation = method === 'roux' ? roux.notation() : null;

	function step(
		index: number,
		parentName: string | null,
		from: number,
		to: number,
		extras: StepExtras = {},
	): SolveStepData {
		const moves = turns.slice(from, to).map(({turn}) => turn);
		const displayed = processSmartTurns(
			notation
				? notation.moves.filter(({end}) => end > from && end <= to).map(({turn}) => turn)
				: moves,
			true,
		);
		const startedAt = turns[Math.max(from - 1, 0)].completedAt;
		const timeMs = moves.length ? turns[to - 1].completedAt - startedAt : 0;
		const recognitionMs = moves.length ? turns[from].completedAt - startedAt : 0;
		const time = timeMs / 1000;

		return {
			index,
			parentName,
			skipped: extras.skipped ?? !moves.length,
			turns: moves,
			recognitionTime: recognitionMs / 1000,
			executionTime: (timeMs - recognitionMs) / 1000,
			tps: time > 0 ? Math.floor((displayed.length / time) * 100) / 100 : 0,
			turnsString: displayed.join(' '),
			turnCount: displayed.length,
			quarterTurnCount: countQuarterTurns(moves),
			startTurnIndex: from,
			endTurnIndex: to - 1,
			time,
			slot: extras.slot ?? null,
			block: extras.block ?? null,
			ollCaseKey: extras.ollCaseKey,
			pllCaseKey: extras.pllCaseKey,
			caseKey: extras.caseKey,
		};
	}

	const analysis = {
		method,
		shapes,
		settled: !!picked || rouxSettled || !shapes.length,
		crossFace: FACES[layout.base],
		orientation: notation?.orientation ?? null,
		moves: notation?.moves ?? null,
	};

	if (method === 'roux') {
		const {firstBlock, blocks, corners, sliceEdges, sideEdges, bottomFace} = roux;
		return {
			...analysis,
			crossFace: bottomFace,
			steps: {
				fb: step(0, null, 0, firstBlock, {block: roux.leftFace + bottomFace}),
				sb: step(1, null, firstBlock, blocks, {block: roux.rightFace + bottomFace}),
				cmll: step(2, null, blocks, corners, {caseKey: roux.cmllKey}),
				lse: step(3, null, corners, turns.length),
				lse_eo: step(0, 'lse', corners, sliceEdges),
				lse_ulur: step(1, 'lse', sliceEdges, sideEdges),
				lse_l4e: step(2, 'lse', sideEdges, turns.length),
			},
		};
	}

	const start = method === 'zz' ? zz!.start : cross;
	const slots = method === 'zz' ? zz!.slots : getSlotEnds(states, layout, cross, f2l);
	const slotStep = (i: number) =>
		step(i, 'f2l', i ? slots[i - 1].end : start, slots[i].end, {slot: slots[i].name});
	const lastLayer: Record<string, SolveStepData> =
		method === 'zz' && pll.skipped && oll.to > f2l
			? {
					zbll: step(2, null, f2l, turns.length, {
						caseKey: getZbllCaseKey(states[f2l], layout),
					}),
				}
			: {
					oll: step(2, null, oll.from, oll.to, {ollCaseKey: oll.key}),
					pll: step(3, null, pll.from, pll.to, {
						skipped: pll.skipped,
						pllCaseKey: pll.key,
					}),
				};

	return {
		...analysis,
		steps: {
			[method === 'zz' ? zz!.variant : 'cross']: step(0, null, 0, start),
			f2l: step(1, null, start, f2l),
			...lastLayer,
			f2l_1: slotStep(0),
			f2l_2: slotStep(1),
			f2l_3: slotStep(2),
			f2l_4: slotStep(3),
		},
	};
}

export function getSmartTurnStats(
	turns: RecordedSmartTurn[],
	analysis: SolveStepAnalysis | null = null,
): SmartSolveStats {
	const moves = turns.map(({turn}) => turn);
	const turnCount = processSmartTurns(
		analysis?.moves?.map(({turn}) => turn) ?? moves,
		true,
	).length;
	const durationMs = turns.length
		? turns[turns.length - 1].completedAt - turns[0].completedAt
		: 0;

	let pauseCount = 0;
	let pauseMs = 0;
	let longestPauseMs = 0;
	for (let i = 1; i < turns.length; i += 1) {
		const gap = turns[i].completedAt - turns[i - 1].completedAt;
		if (gap < SMART_PAUSE_MS) continue;

		pauseCount += 1;
		pauseMs += gap;
		longestPauseMs = Math.max(longestPauseMs, gap);
	}

	const steps = analysis ? Object.entries(analysis.steps) : null;
	const leafSteps =
		steps
			?.filter(([name]) => !steps.some(([, step]) => step.parentName === name))
			.map(([, step]) => step) ?? null;
	const sumSeconds = (pick: (step: SolveStepData) => number) =>
		leafSteps
			? Math.round(leafSteps.reduce((sum, step) => sum + pick(step), 0) * 1000) / 1000
			: null;

	return {
		turn_count: turnCount,
		quarter_turn_count: countQuarterTurns(moves),
		duration: durationMs / 1000,
		tps: durationMs > 0 ? Math.floor((turnCount / (durationMs / 1000)) * 100) / 100 : 0,
		cross_face: analysis?.crossFace ?? null,
		method: analysis?.method ?? null,
		methods: analysis ? ['cfop', ...analysis.shapes] : null,
		orientation: analysis?.orientation ?? null,
		moves: analysis?.moves ?? null,
		recognition_time: sumSeconds((step) => step.recognitionTime),
		execution_time: sumSeconds((step) => step.executionTime),
		pause_count: pauseCount,
		pause_time: pauseMs / 1000,
		longest_pause: longestPauseMs / 1000,
		fluency:
			durationMs > 0 ? Math.round(((durationMs - pauseMs) / durationMs) * 10000) / 10000 : 0,
	};
}

// Step detection covers 3x3 methods, so other smart cube puzzles only get their full solution
function hasSolveSteps(eventType: string | null | undefined) {
	return eventType === '333';
}

function stepSummary(name: string, step: SolveStepData): SolveStepSummary {
	return {
		turn_count: step.turnCount,
		quarter_turn_count: step.quarterTurnCount,
		turns: step.turnsString,
		total_time: step.time,
		execution_time: step.executionTime,
		parent_name: step.parentName,
		tps: step.tps,
		recognition_time: step.recognitionTime,
		oll_case_key: step.ollCaseKey || null,
		pll_case_key: step.pllCaseKey || null,
		case_key: step.caseKey || null,
		case_name: getLastLayerCaseName(step.ollCaseKey ?? step.pllCaseKey ?? step.caseKey),
		slot: step.slot,
		block: step.block,
		skipped: step.skipped,
		step_name: name,
	};
}

type SmartRecording = Pick<
	Solve,
	'event_type' | 'is_smart_cube' | 'smart_turns' | 'smart_method' | 'source_solve_id'
>;

function analyzeRecording(solve: SmartRecording, usual: SolveMethod | null = null) {
	if (!solve.is_smart_cube || !solve.smart_turns) return null;

	try {
		const turns = decodeSmartTurns(solve.smart_turns);
		const analysis =
			!solve.source_solve_id && hasSolveSteps(solve.event_type)
				? analyzeSolveSteps(turns, usual, solve.smart_method)
				: null;
		return {
			turns,
			analysis,
			steps: Object.entries(analysis?.steps ?? {}),
			stats: getSmartTurnStats(turns, analysis),
		};
	} catch {
		return null;
	}
}

export function needsMethodHistory(solve: SmartRecording) {
	return analyzeRecording(solve)?.analysis?.settled === false;
}

export function getHistoryMethod(history: SmartRecording[]): SolveMethod | null {
	const analyzed = history.flatMap((solve) => analyzeRecording(solve)?.analysis ?? []);
	const share = (method: SolveMethod) =>
		analyzed.filter(({shapes}) => shapes.includes(method)).length / (analyzed.length || 1);
	const method = share('roux') >= share('zz') ? 'roux' : 'zz';
	return share(method) >= METHOD_HISTORY_SHARE ? method : null;
}

export function getSmartAverages(
	solves: (SmartRecording & {time: number | null})[],
	usual: SolveMethod | null = null,
) {
	const steps = new Map<string, {total: number; count: number}>();
	let total = 0;
	let count = 0;
	for (const solve of solves) {
		const recording = analyzeRecording(solve, usual);
		if (!recording || !solve.time) continue;
		total += solve.time;
		count++;
		for (const [name, step] of recording.steps) {
			if (step.skipped) continue;
			const sum = steps.get(name) ?? {total: 0, count: 0};
			sum.total += step.time;
			sum.count++;
			steps.set(name, sum);
		}
	}
	return {
		count,
		time: count ? total / count : null,
		steps: Object.fromEntries(
			Array.from(steps, ([name, sum]) => [name, sum.total / sum.count]),
		),
	};
}

export function getSharedSolveAnalysis(
	solve: SmartRecording & Pick<Solve, 'smart_turn_count' | 'raw_time' | 'inspection_time'>,
	usual: SolveMethod | null = null,
) {
	const recording = analyzeRecording(solve, usual);
	if (!recording) return null;
	const {turns, steps, stats} = recording;
	return {
		solution: processSmartTurns(turns, true).join(' '),
		smart_turns: encodeSmartTurns(turns),
		smart_turn_count: solve.smart_turn_count,
		raw_time: solve.raw_time,
		inspection_time: solve.inspection_time,
		solve_method_steps: steps.map(([name, step]) => stepSummary(name, step)),
		smart_stats: stats,
	};
}

// Steps are derived on read rather than stored, since they're fully determined by the recorded turns
export function getOwnedSolveAnalysis(
	solve: SmartRecording & Pick<Solve, 'id' | 'created_at'>,
	usual: SolveMethod | null = null,
) {
	const recording = analyzeRecording(solve, usual);
	const steps: SolveMethodStep[] = (recording?.steps ?? []).map(([name, step]) => ({
		id: `${solve.id}:${name}`,
		solve_id: solve.id,
		...stepSummary(name, step),
		method_name: recording?.analysis?.method ?? 'cfop',
		step_index: step.index,
		created_at: solve.created_at,
	}));
	return {solve_method_steps: steps, smart_stats: recording?.stats ?? null};
}

// Re-encodes turns compactly (older clients still send JSON) and flags the solve as a regular one if its turns
// can't be decoded, so solve pages never show a broken smart solve
export function prepareSmartSolve<
	T extends {
		event_type?: string | null;
		is_smart_cube?: boolean | null;
		smart_turns?: string | null;
	},
>(solve: T): {solve: T; algorithmCases: ReturnType<typeof getAlgorithmCases>} {
	if (!solve.is_smart_cube) return {solve, algorithmCases: []};

	try {
		const turns = decodeSmartTurns(solve.smart_turns ?? '');
		const algorithmCases = hasSolveSteps(solve.event_type) ? getAlgorithmCases(turns) : [];
		return {solve: {...solve, smart_turns: encodeSmartTurns(turns)}, algorithmCases};
	} catch (e) {
		logger.warn('Failed to reconstruct smart cube solve steps', {error: e});
		return {solve: {...solve, is_smart_cube: false}, algorithmCases: []};
	}
}

function getAlgorithmCases(turns: RecordedSmartTurn[]) {
	const solve = reconstructSolve(turns);
	if (!solve) throw new Error('Smart cube turns do not form a solve');
	if (analyzeSolveSteps(turns)?.method === 'roux') return [];

	const cases = [...getAlgorithmStepCases(solve, 'oll'), ...getAlgorithmStepCases(solve, 'pll')];
	return cases.flatMap(({key, from, to}) => {
		const completedAt = turns[to - 1].completedAt;
		const executionTime = (completedAt - turns[from].completedAt) / 1000;
		if (executionTime <= 0) return [];

		const moves = turns.slice(from, to);
		return [
			{
				endOffsetMs: turns.at(-1)!.completedAt - completedAt,
				trainer_name: key,
				time: executionTime,
				raw_time: executionTime,
				scramble: reverseScramble(moves.map(({turn}) => turn)).join(' '),
				smart_turns: encodeSmartTurns(moves),
				smart_turn_count: moves.length,
			},
		];
	});
}
