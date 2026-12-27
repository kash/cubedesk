import {Random, randomPermutation} from '@/util/scramble/random';

export const faces = 'URFDLB';
const neighbors = ['BRFL', 'UBDF', 'URDL', 'FRBL', 'UFDB', 'ULDR'].map((ring) =>
	ring.split('').map((face) => faces.indexOf(face)),
);

export function range(count: number) {
	return Array.from({length: count}, (_, i) => i);
}

export function parity(permutation: number[]) {
	let result = 0;
	for (let i = 0; i < permutation.length; i++) {
		for (let j = 0; j < i; j++) {
			result ^= Number(permutation[i] < permutation[j]);
		}
	}
	return result;
}

function rotate(face: number, turns: number, side: number) {
	const ring = neighbors[face];
	const i = ring.indexOf(side);
	return i < 0 ? side : ring[(i + turns) % 4];
}

function stickerPermutation(face: number, turns: number, width: number) {
	const source = range(96);

	for (let i = 0; i < 96; i++) {
		const side = Math.floor(i / 16);
		const [top, right, bottom, left] = neighbors[side];
		const distances = [0, 0, 0, 0, 0, 0];
		distances[(side + 3) % 6] = 3;
		distances[top] = Math.floor(i / 4) % 4;
		distances[bottom] = 3 - distances[top];
		distances[left] = i % 4;
		distances[right] = 3 - distances[left];
		if (distances[face] >= width) {
			continue;
		}
		const dest = rotate(face, turns, side);
		const row = distances[rotate(face, 4 - turns, neighbors[dest][0])];
		const col = distances[rotate(face, 4 - turns, neighbors[dest][3])];
		source[16 * dest + 4 * row + col] = i;
	}
	return source;
}

const centers = [0, 3, 2, 5, 1, 4].flatMap((face) => [5, 6, 9, 10].map((i) => face * 16 + i));
const corners = [
	[15, 16, 35],
	[12, 32, 67],
	[0, 64, 83],
	[3, 80, 19],
	[51, 47, 28],
	[48, 79, 44],
	[60, 95, 76],
	[63, 31, 92],
];

export const pairs = ['UF', 'UB', 'DF', 'DB', 'UR', 'UL', 'DR', 'DL', 'RF', 'RB', 'LF', 'LB'];
const wings = [...pairs, ...pairs.map(([a, b]) => b + a)].map(([a, b]) => {
	const first = faces.indexOf(a);
	const second = faces.indexOf(b);
	return [
		first * 16 + [1, 7, 14, 8][neighbors[first].indexOf(second)],
		second * 16 + [2, 11, 13, 4][neighbors[second].indexOf(first)],
	];
});

export const moves = range(27).map((id) => {
	const layer = Math.floor(id / 3);
	const face = layer % 6;
	const turns = (id % 3) + 1;
	const wide = layer >= 6;
	const stickers = stickerPermutation(face, turns, wide ? 2 : 1);
	return {
		id,
		layer,
		face,
		turns,
		wide,
		axis: face % 3,
		wingParity: Number(wide && turns !== 2),
		stickers,
		centers: centers.map((position) => centers.indexOf(stickers[position])),
		wings: wings.map(([position]) => wings.findIndex(([a]) => a === stickers[position])),
	};
});

export type Move = (typeof moves)[number];

export function successors(group: Move[]) {
	return [...moves, null].map((last) =>
		group.filter((move) => !last || move.axis !== last.axis || move.layer > last.layer),
	);
}

export function nearSolvedStates() {
	const states = new Set<string>();
	for (const [up, ring] of neighbors.entries()) {
		for (const [i, front] of ring.entries()) {
			const right = ring[(i + 3) % 4];
			const positive = [up, right, front];
			const frame = [...positive, ...positive.map((face) => (face + 3) % 6)];
			const solved = frame.map((color) => faces[color].repeat(16)).join('');
			states.add(solved);
			for (const move of moves) {
				states.add(move.stickers.map((source) => solved[source]).join(''));
			}
		}
	}
	return states;
}

export function randomCube(random: Random) {
	const centerColors = randomPermutation(random, 24).map((piece) => Math.floor(piece / 4));
	const wingPieces = randomPermutation(random, 24);
	const cornerPieces = randomPermutation(random, 8);
	const stickers = new Array<number>(96);

	centers.forEach((position, i) => {
		stickers[position] = centerColors[i];
	});
	wings.forEach((wing, i) => {
		wing.forEach((position, j) => {
			stickers[position] = Math.floor(wings[wingPieces[i]][j] / 16);
		});
	});
	let twists = 0;
	corners.forEach((corner, i) => {
		const twist = i < 7 ? random.int(3) : (3 - (twists % 3)) % 3;
		twists += twist;
		corner.forEach((position, j) => {
			stickers[position] = Math.floor(corners[cornerPieces[i]][(j + twist) % 3] / 16);
		});
	});
	return {
		stickers,
		centers: centerColors,
		wings: wingPieces,
		cornerParity: parity(cornerPieces),
		wingParity: parity(wingPieces),
	};
}

export type Cube = ReturnType<typeof randomCube>;

export function applyMoves(state: number[], path: Move[], part: 'centers' | 'wings' | 'stickers') {
	let current = state;
	for (const move of path) {
		current = move[part].map((source) => current[source]);
	}
	return current;
}

export function reduceTo333(stickers: number[]) {
	const frame = range(6).map((i) => stickers[16 * i + 5]);
	const facelets = range(6)
		.flatMap((face) =>
			[0, 1, 3, 4, 5, 7, 12, 13, 15].map(
				(position) => faces[frame.indexOf(stickers[16 * face + position])],
			),
		)
		.join('');
	return {frame, facelets};
}

const suffixes = ['', '2', "'"];

export function invert(path: Move[], finish: string, frame: number[]) {
	const solution = path.slice();
	if (finish) {
		for (const token of finish.split(' ')) {
			solution.push(moves[faces.indexOf(token[0]) * 3 + suffixes.indexOf(token.slice(1))]);
		}
	}
	const result: Move[] = [];
	for (const move of solution.reverse()) {
		let turns = 4 - move.turns;
		let face = frame[move.face];
		if (move.wide && face >= 3) {
			face -= 3;
			frame = frame.map((side) => rotate(face, turns, side));
		}
		const layer = face + (move.wide ? 6 : 0);
		for (let i = result.length - 1; i >= 0; i--) {
			if (result[i].axis !== face % 3) {
				break;
			}
			if (result[i].layer === layer) {
				turns = (result[i].turns + turns) % 4;
				result.splice(i, 1);
				break;
			}
		}
		if (turns) {
			result.push(moves[layer * 3 + turns - 1]);
		}
	}
	return result
		.map(({face, wide, turns}) => faces[face] + (wide ? 'w' : '') + suffixes[turns - 1])
		.join(' ');
}
