import {Random} from '@/util/scramble/random';

const TURNS = ['UR', 'DR', 'DL', 'UL', 'U', 'R', 'D', 'L', 'ALL'];
const BACK_TURNS_START = 4;

function randomTurn(name: string, random: Random): string {
	const turn = random.int(12) - 5;
	return `${name}${Math.abs(turn)}${turn >= 0 ? '+' : '-'}`;
}

export function generateClock(random: Random): {scramble: string} {
	const moves: string[] = [];

	for (const turn of TURNS) {
		moves.push(randomTurn(turn, random));
	}
	moves.push('y2');
	for (const turn of TURNS.slice(BACK_TURNS_START)) {
		moves.push(randomTurn(turn, random));
	}

	return {scramble: moves.join(' ')};
}
