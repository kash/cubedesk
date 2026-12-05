import {Random} from '@/util/scramble/random';

const LINES = 7;
const MOVES_PER_LINE = 10;

export function generateMegaminx(random: Random): {scramble: string} {
	const moves: string[] = [];

	for (let line = 0; line < LINES; line++) {
		let direction = 0;
		for (let i = 0; i < MOVES_PER_LINE; i++) {
			direction = random.int(2);
			moves.push((i % 2 === 0 ? 'R' : 'D') + (direction === 0 ? '++' : '--'));
		}
		moves.push(direction === 0 ? 'U' : "U'");
	}

	return {scramble: moves.join(' ')};
}
