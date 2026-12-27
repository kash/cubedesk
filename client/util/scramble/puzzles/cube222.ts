import {cornerStickers} from '@/util/scramble/puzzles/cornerStickers';
import {
	buildOrbit,
	effortBounds,
	rotate,
	shortScramble,
	stickerTurns,
} from '@/util/scramble/puzzles/shortSearch';
import {Random} from '@/util/scramble/random';

const FACES = 'URF';
const corners = [...cornerStickers.U, ...cornerStickers.D];
const {U, R, F, D, L, B} = cornerStickers;
const stickers = [U, R, F, D, L, B].flatMap(([tl, tr, br, bl]) => [tl, tr, bl, br]);

function createOrbits() {
	const turns = stickerTurns(stickers, [
		(piece) => (piece.includes('U') ? rotate(piece, 'FLBR') : piece),
		(piece) => (piece.includes('R') ? rotate(piece, 'UBDF') : piece),
		(piece) => (piece.includes('F') ? rotate(piece, 'URDL') : piece),
	]);
	const orientations = stickers.map((piece) => piece.search(/[UD]/));
	const pieces = stickers.map((piece, i) => {
		const upOrDown = orientations[i];
		return corners.indexOf(piece.slice(upOrDown) + piece.slice(0, upOrDown));
	});

	const permutations = buildOrbit(pieces.join(''), turns, 4);
	const twists = buildOrbit(orientations.join(''), turns, 4);
	return {
		permutations,
		twists,
		bounds: {
			cost: effort,
			first: effortBounds(permutations, FACES, effort),
			second: effortBounds(twists, FACES, effort),
		},
	};
}

function effort(face: string, previous: string) {
	const front = face === 'F';
	const regrip = (front && previous === 'R') || (face === 'R' && previous === 'F');
	return Number(front) + Number(regrip);
}

let orbits: ReturnType<typeof createOrbits>;

export function generateCube222(random: Random) {
	const {permutations, twists, bounds} = (orbits ??= createOrbits());
	const {
		scramble,
		first: pieces,
		second: orientations,
	} = shortScramble(random, FACES, permutations, twists, 4, bounds);
	const state = stickers
		.map((_, i) => corners[Number(pieces[i])][(3 - Number(orientations[i])) % 3])
		.join('');
	return {scramble, state};
}
