import {Random} from '@/util/scramble/random';

const AXES = [
	['U', 'D'],
	['F', 'B'],
	['L', 'BR'],
	['R', 'BL'],
];
const FACES = AXES.flatMap((faces, axis) => faces.map((face) => ({axis, face})));
const MOVE_COUNT = 30;

export function generateFto(random: Random): {scramble: string} {
	const moves: string[] = [];
	let lastAxis = -1;
	let blocked: string[] = [];

	while (moves.length < MOVE_COUNT) {
		const candidates = FACES.filter((move) => !blocked.includes(move.face));
		const move = candidates[random.int(candidates.length)];
		if (move.axis !== lastAxis) {
			lastAxis = move.axis;
			blocked = [];
		}

		blocked.push(move.face);
		moves.push(move.face + (random.int(2) === 0 ? '' : "'"));
	}

	return {scramble: moves.join(' ')};
}
