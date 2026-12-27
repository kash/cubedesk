import {buildOrbit, rotate, shortScramble, stickerTurns} from '@/util/scramble/puzzles/shortSearch';
import {Random} from '@/util/scramble/random';

const faces = ['BULR', 'RBUL', 'LUBR', 'ULRB'];
const centers = faces.flatMap(([face, a, b, c]) => [face + c, face + b, face + a]);

function edgeName(face: string, a: string, b: string) {
	return face + (a < b ? a + b : b + a);
}

const edges = faces.flatMap(([face, a, b, c]) => [
	edgeName(face, b, c),
	edgeName(face, a, c),
	edgeName(face, a, b),
]);

const cycles = ['LBR', 'RBU', 'UBL', 'RUL'];
const vertices = 'ULRB';
const solved = 'GGGRRRBBBYYY';

function createOrbits() {
	const turns = cycles.map((cycle, i) => (sticker: string) => {
		if (!sticker.slice(1).includes(vertices[i])) {
			return sticker;
		}

		const moved = rotate(sticker, cycle);
		return moved.length === 2 ? moved : edgeName(moved[0], moved[1], moved[2]);
	});
	return {
		centerOrbit: buildOrbit(solved, stickerTurns(centers, turns)),
		edgeOrbit: buildOrbit(solved, stickerTurns(edges, turns)),
	};
}

let orbits: ReturnType<typeof createOrbits>;

export function generatePyraminx(random: Random) {
	const {centerOrbit, edgeOrbit} = (orbits ??= createOrbits());
	const {
		scramble,
		first: centerColors,
		second: edgeColors,
	} = shortScramble(random, vertices, centerOrbit, edgeOrbit, 6);
	const amounts = cycles.map(() => random.int(3));
	const tips = centers.map((sticker) => {
		const i = vertices.indexOf(sticker[1]);
		for (let j = 0; j < amounts[i]; j++) {
			sticker = rotate(sticker, cycles[i]);
		}
		return sticker;
	});

	const tipColors = centers.map((sticker) => centerColors[tips.indexOf(sticker)]);
	const state = faces
		.map((_, face) => {
			const i = face * 3;
			return (
				tipColors[i] +
				edgeColors[i] +
				tipColors[i + 1] +
				edgeColors[i + 1] +
				edgeColors[i + 2] +
				tipColors[i + 2] +
				centerColors.slice(i, i + 3)
			);
		})
		.join('');
	const suffix = amounts
		.map((amount, i) =>
			amount ? ' ' + vertices[i].toLowerCase() + (amount === 2 ? "'" : '') : '',
		)
		.join('');
	return {scramble: scramble + suffix, state};
}
