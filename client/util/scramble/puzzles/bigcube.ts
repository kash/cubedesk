import {Random} from '@/util/scramble/random';

const FACES = ['R', 'U', 'F', 'L', 'D', 'B'];
const DIRECTIONS = ['', '2', "'"];
const MOVE_COUNTS: Record<number, number> = {5: 60, 6: 80, 7: 100};

interface BigCubeMove {
	axis: number;
	face: number;
	slice: number;
	name: string;
}

function getMoves(size: number): BigCubeMove[] {
	const moves: BigCubeMove[] = [];
	const maxSlice = Math.floor(size / 2) - 1;

	for (let slice = 0; slice <= maxSlice; slice++) {
		for (let face = 0; face < FACES.length; face++) {
			const halfOfEvenCube = size % 2 === 0 && slice === maxSlice;
			if (face >= 3 && halfOfEvenCube) {
				continue;
			}

			const prefix = slice > 1 ? String(slice + 1) : '';
			const wide = slice > 0 ? 'w' : '';
			for (const direction of DIRECTIONS) {
				moves.push({
					axis: face % 3,
					face,
					slice,
					name: `${prefix}${FACES[face]}${wide}${direction}`,
				});
			}
		}
	}

	return moves;
}

export function generateBigCube(size: number, random: Random): {scramble: string} {
	const moves = getMoves(size);
	const scramble: BigCubeMove[] = [];

	while (scramble.length < MOVE_COUNTS[size]) {
		const lastAxis = scramble.length ? scramble[scramble.length - 1].axis : -1;
		const blocked = new Set<number>();
		for (let i = scramble.length - 1; i >= 0 && scramble[i].axis === lastAxis; i--) {
			blocked.add(scramble[i].face * size + scramble[i].slice);
		}

		const candidates = moves.filter((move) => !blocked.has(move.face * size + move.slice));
		scramble.push(candidates[random.int(candidates.length)]);
	}

	return {scramble: scramble.map((move) => move.name).join(' ')};
}
