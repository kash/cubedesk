import {SMART_PAUSE_MS} from '@/shared/smart_turns';
import {SolveAnalysis, SolverMove} from '@/types/solve';
import {processSmartTurns} from '@/util/smart_scramble';
import {Replay} from '../replay/replay';
import {getSolveStepsWithoutParents} from '../util/solution';

const STEP_NAMES: Record<string, string> = {
	cross: 'Cross',
	fb: 'FB',
	sb: 'SB',
	lse_eo: 'EO',
	lse_ulur: 'UL/UR',
	lse_l4e: 'L4E',
	eoline: 'EOLine',
	eocross: 'EOCross',
};

export function getSteps(solve: SolveAnalysis) {
	let end = 0;
	return getSolveStepsWithoutParents(solve).map((step) => {
		const start = end;
		end += Math.round((step.total_time ?? 0) * 1000);
		const pair = step.step_name.startsWith('f2l_');
		const name = pair
			? 'Pair ' + step.step_name.slice(-1)
			: (STEP_NAMES[step.step_name] ?? step.step_name.toUpperCase());
		return {...step, start, end, name};
	});
}

export type Step = ReturnType<typeof getSteps>[number];

export function getTimeline({turns, duration}: Replay, solverMoves?: SolverMove[] | null) {
	const pauses = turns.flatMap(({completedAt}, i) => {
		const start = turns[i - 1]?.completedAt ?? 0;
		const length = completedAt - start;
		return length >= SMART_PAUSE_MS ? [{start, end: completedAt, length, index: i}] : [];
	});
	const pauseTime = pauses.reduce((sum, p) => sum + p.length, 0);
	const sequence = solverMoves?.length
		? solverMoves
		: turns.map(({turn}, i) => ({turn, end: i + 1}));
	const moves = processSmartTurns(sequence, true);
	const turnEnds: number[] = [];
	let index = 0;
	for (const move of moves) {
		if (sequence[index].turn !== move) index++;
		turnEnds.push(sequence[index++].end);
	}
	const stamps = turnEnds.map((end) => turns[end - 1].completedAt);
	const tps = duration ? Math.floor((moves.length * 100000) / duration) / 100 : 0;
	return {pauses, pauseTime, moves, stamps, turnEnds, tps, duration};
}

export type Timeline = ReturnType<typeof getTimeline>;

export function speedCurve({stamps, duration, tps}: Timeline) {
	const samples = 500;
	const speed = new Array<number>(samples + 1).fill(0);
	const sigma = 125;
	const ms = duration / samples;
	for (const t of stamps) {
		const first = Math.max(0, Math.ceil((t - 4 * sigma) / ms));
		const last = Math.min(samples, Math.floor((t + 4 * sigma) / ms));
		for (let i = first; i <= last; i++) {
			const distance = (i * ms - t) / sigma;
			speed[i] +=
				(Math.exp(-0.5 * distance * distance) * 1000) / (sigma * Math.sqrt(2 * Math.PI));
		}
	}
	const scale = Math.max(4, Math.ceil(Math.max(tps, ...speed) / 4) * 4);
	const path = speed
		.map(
			(v, i) =>
				(i ? 'L' : 'M') +
				((i * 800) / samples).toFixed(1) +
				' ' +
				(128 * (1 - v / scale)).toFixed(1),
		)
		.join(' ');
	return {scale, path};
}
