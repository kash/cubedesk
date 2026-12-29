import {decodeSmartTurns, RecordedSmartTurn} from '@/shared/smart_turns';
import {reverseScramble} from '@/util/smart_scramble';
import {isSmartCubeEvent, SmartPuzzle} from '@/util/smart-cube/puzzle';
import {useMemo} from 'react';

export interface Replay {
	event: SmartPuzzle;
	moves: string[];
	turns: RecordedSmartTurn[];
	duration: number;
}

const FACE_TURN = /^[URFDLB][2']?$/;
const TURN_MS = 100;
export const START = {time: -TURN_MS, cursor: 0};

function buildReplay(
	event: string | null | undefined,
	scramble: string | null | undefined,
	encoded: string | null | undefined,
): Replay | null {
	if (!event || !isSmartCubeEvent(event) || !encoded) return null;

	let turns: RecordedSmartTurn[];
	try {
		turns = decodeSmartTurns(encoded);
	} catch {
		return null;
	}
	if (!turns.length) return null;

	let previous = turns[0].completedAt;
	let duration = 0;
	for (const move of turns) {
		if (!FACE_TURN.test(move.turn) || !Number.isSafeInteger(move.completedAt)) return null;
		duration += Math.max(0, move.completedAt - previous);
		previous = move.completedAt;
		move.completedAt = duration;
	}
	const solution = turns.map(({turn}) => turn);
	const setup = scramble?.trim() ? scramble.trim().split(/\s+/) : reverseScramble(solution);
	if (!setup.every((move) => FACE_TURN.test(move))) return null;
	return {event, moves: setup.concat(solution), turns, duration};
}

export function useReplay(
	event?: string | null,
	scramble?: string | null,
	encoded?: string | null,
) {
	return useMemo(() => buildReplay(event, scramble, encoded), [event, scramble, encoded]);
}

export function positionAt(turns: RecordedSmartTurn[], time: number) {
	const next = turns.findIndex((move) => move.completedAt > time);
	if (next === -1) return {time, cursor: turns.length};

	const end = turns[next].completedAt;
	const start = Math.max(end - TURN_MS, next ? turns[next - 1].completedAt : START.time);
	const fraction = Math.max(0, (time - start) / (end - start));
	return {time, cursor: next + fraction};
}
