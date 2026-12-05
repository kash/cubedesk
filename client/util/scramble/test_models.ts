// Sticker models ported from the puzzle classes in TNoodle (https://github.com/thewca/tnoodle-lib), GPL-3.0.
import {Cube222State, packOrient, packPerm} from '@/util/scramble/puzzles/cube222';
import {
	packEdgeOrient,
	packEdgePerm,
	packCornerOrient as packPyraminxCornerOrient,
	PyraminxState,
} from '@/util/scramble/puzzles/pyraminx';
import {
	packCenterPerm,
	packCornerOrient as packSkewbCornerOrient,
	SkewbState,
} from '@/util/scramble/puzzles/skewb';
import {Square1Cube} from '@/util/scramble/puzzles/square1';

type Sticker = [number, number, number];
export type CubeImage = number[][][];

const CUBE_FACES = 'RUFLDB';
const [R, U, F, L, D, B] = [0, 1, 2, 3, 4, 5];
const ROTATIONS: Record<string, number> = {x: R, y: U, z: F};

function splitMoves(scramble: string): string[] {
	return scramble.split(/\s+/).filter(Boolean);
}

function cycleStickers(image: CubeImage, stickers: Sticker[], dir: number) {
	const values = stickers.map(([f, x, y]) => image[f][x][y]);
	stickers.forEach(([f, x, y], i) => {
		image[f][x][y] = values[(i + dir) % 4];
	});
}

function turnSlice(image: CubeImage, face: number, slice: number, dir: number) {
	const size = image[0].length;
	const s = size - 1;
	let sface = face;
	let sslice = slice;
	let sdir = dir;
	if (face < 3) {
		sface = face + 3;
		sslice = s - slice;
		sdir = 4 - dir;
	}

	for (let j = 0; j < size; j++) {
		if (sface === L) {
			cycleStickers(
				image,
				[
					[U, j, sslice],
					[B, s - j, s - sslice],
					[D, j, sslice],
					[F, j, sslice],
				],
				sdir,
			);
		} else if (sface === D) {
			cycleStickers(
				image,
				[
					[L, s - sslice, j],
					[B, s - sslice, j],
					[R, s - sslice, j],
					[F, s - sslice, j],
				],
				sdir,
			);
		} else {
			cycleStickers(
				image,
				[
					[U, sslice, j],
					[R, j, s - sslice],
					[D, s - sslice, s - j],
					[L, s - j, sslice],
				],
				sdir,
			);
		}
	}

	const turnedFaces: [number, number][] = [];
	if (slice === 0) {
		turnedFaces.push([face, 4 - dir]);
	}
	if (slice === s) {
		turnedFaces.push([(face + 3) % 6, dir]);
	}
	for (const [f, faceDir] of turnedFaces) {
		for (let j = 0; j < Math.floor((size + 1) / 2); j++) {
			for (let k = 0; k < Math.floor(size / 2); k++) {
				cycleStickers(
					image,
					[
						[f, j, k],
						[f, k, s - j],
						[f, s - j, s - k],
						[f, s - k, j],
					],
					faceDir,
				);
			}
		}
	}
}

export function applyCubeMoves(size: number, scramble: string): CubeImage {
	const image: CubeImage = Array.from({length: 6}, (_, face) =>
		Array.from({length: size}, () => new Array<number>(size).fill(face)),
	);

	for (const move of splitMoves(scramble)) {
		const match = /^(\d*)([RUFLDBxyz])(w?)(2|')?$/.exec(move);
		if (!match) {
			throw new Error(`Invalid cube move: ${move}`);
		}

		const [, prefix, name, wide, suffix] = match;
		const dir = suffix === '2' ? 2 : suffix === "'" ? 3 : 1;
		const rotation = name in ROTATIONS;
		const face = rotation ? ROTATIONS[name] : CUBE_FACES.indexOf(name);
		const layers = rotation ? size : wide ? Number(prefix || 2) : 1;
		for (let slice = 0; slice < layers; slice++) {
			turnSlice(image, face, slice, dir);
		}
	}

	return image;
}

export function cubeFacelets(image: CubeImage): string {
	return 'URFDLB'
		.split('')
		.map((face) =>
			image[CUBE_FACES.indexOf(face)]
				.flat()
				.map((color) => CUBE_FACES[color])
				.join(''),
		)
		.join('');
}

export function cubeRotations(): string[] {
	const seen = new Map<string, string>();
	const queue = [''];

	while (queue.length) {
		const rotations = queue.shift() ?? '';
		const facelets = cubeFacelets(applyCubeMoves(1, rotations));
		if (!seen.has(facelets)) {
			seen.set(facelets, rotations.trim());
			queue.push(`${rotations} x`, `${rotations} y`, `${rotations} z`);
		}
	}

	return [...seen.values()];
}

export function toCube222State(image: CubeImage): Cube222State {
	const s = image[0].length - 1;
	const stickersByPiece = [
		[image[U][s][s], image[R][0][0], image[F][0][s]],
		[image[U][s][0], image[F][0][0], image[L][0][s]],
		[image[U][0][s], image[B][0][0], image[R][0][s]],
		[image[U][0][0], image[L][0][0], image[B][0][s]],
		[image[D][0][s], image[F][s][s], image[R][s][0]],
		[image[D][0][0], image[L][s][s], image[F][s][0]],
		[image[D][s][s], image[R][s][s], image[B][s][0]],
		[image[D][s][0], image[B][s][s], image[L][s][0]],
	];

	const [dColor, bColor, lColor] = stickersByPiece[7];
	const uColor = (dColor + 3) % 6;
	const colorToValue = new Array<number>(6).fill(0);
	colorToValue[lColor] = 1;
	colorToValue[bColor] = 2;
	colorToValue[dColor] = 4;

	const pieces = stickersByPiece.slice(0, 7).map((stickers) => {
		const value = stickers.reduce((sum, color) => sum + colorToValue[color], 0);
		const turns = stickers.findIndex((color) => color === uColor || color === dColor);
		return (turns << 3) + value;
	});

	return {permutation: packPerm(pieces), orientation: packOrient(pieces)};
}

function cycleThree(image: number[][], cycles: number[][]) {
	for (const [f1, s1, f2, s2, f3, s3] of cycles) {
		const temp = image[f1][s1];
		image[f1][s1] = image[f2][s2];
		image[f2][s2] = image[f3][s3];
		image[f3][s3] = temp;
	}
}

const PYRAMINX_TURNS = [
	[
		[0, 8, 3, 8, 2, 2],
		[0, 1, 3, 1, 2, 4],
		[0, 2, 3, 2, 2, 5],
	],
	[
		[2, 8, 1, 2, 0, 8],
		[2, 7, 1, 1, 0, 7],
		[2, 5, 1, 8, 0, 5],
	],
	[
		[3, 8, 0, 5, 1, 5],
		[3, 7, 0, 4, 1, 4],
		[3, 5, 0, 2, 1, 2],
	],
	[
		[1, 8, 2, 2, 3, 5],
		[1, 7, 2, 1, 3, 4],
		[1, 5, 2, 8, 3, 2],
	],
];
const PYRAMINX_TIP_TURNS = [
	[[0, 0, 3, 0, 2, 3]],
	[[0, 6, 2, 6, 1, 0]],
	[[0, 3, 1, 3, 3, 6]],
	[[1, 6, 2, 0, 3, 3]],
];

export function applyPyraminxScramble(scramble: string): PyraminxState {
	const image = Array.from({length: 4}, (_, face) => new Array<number>(9).fill(face));

	for (const move of splitMoves(scramble)) {
		const axis = 'ulrb'.indexOf(move[0].toLowerCase());
		if (axis === -1 || !/^[ULRBulrb]'?$/.test(move)) {
			throw new Error(`Invalid Pyraminx move: ${move}`);
		}

		const tipOnly = move[0] === move[0].toLowerCase();
		for (let i = 0; i < (move.endsWith("'") ? 2 : 1); i++) {
			if (!tipOnly) {
				cycleThree(image, PYRAMINX_TURNS[axis]);
			}
			cycleThree(image, PYRAMINX_TIP_TURNS[axis]);
		}
	}

	const colorToValue = [0, 1, 2, 4];
	const edges = [
		[image[0][5], image[1][2]],
		[image[0][8], image[2][5]],
		[image[1][8], image[2][8]],
		[image[0][2], image[3][8]],
		[image[1][5], image[3][5]],
		[image[2][2], image[3][2]],
	].map(([a, b]) => colorToValue[a] + colorToValue[b] - 1 + (a > b ? 8 : 0));

	const cornerStickers = [
		[image[0][1], image[2][4], image[3][1]],
		[image[0][7], image[1][1], image[2][7]],
		[image[0][4], image[3][7], image[1][4]],
		[image[1][7], image[3][4], image[2][1]],
	];
	const tipStickers = [
		[image[0][0], image[2][3], image[3][0]],
		[image[0][6], image[1][0], image[2][6]],
		[image[0][3], image[3][6], image[1][3]],
		[image[1][6], image[3][3], image[2][0]],
	];

	return {
		edgePerm: packEdgePerm(edges),
		edgeOrient: packEdgeOrient(edges),
		cornerOrient: packPyraminxCornerOrient(
			cornerStickers.map((stickers) => stickers.indexOf(Math.min(...stickers))),
		),
		tips: packPyraminxCornerOrient(
			tipStickers.map((stickers, i) => stickers.indexOf(cornerStickers[i][0])),
		),
	};
}

const SKEWB_TURNS = [
	[
		[2, 0, 3, 0, 1, 0],
		[2, 4, 3, 2, 1, 3],
		[2, 2, 3, 1, 1, 4],
		[2, 3, 3, 4, 1, 1],
		[4, 4, 5, 3, 0, 4],
	],
	[
		[0, 0, 1, 0, 5, 0],
		[0, 2, 1, 2, 5, 1],
		[0, 4, 1, 4, 5, 2],
		[0, 1, 1, 1, 5, 3],
		[4, 1, 2, 2, 3, 4],
	],
	[
		[4, 0, 5, 0, 3, 0],
		[4, 3, 5, 4, 3, 3],
		[4, 1, 5, 3, 3, 1],
		[4, 4, 5, 2, 3, 4],
		[2, 3, 0, 1, 1, 4],
	],
	[
		[1, 0, 3, 0, 5, 0],
		[1, 4, 3, 4, 5, 3],
		[1, 3, 3, 3, 5, 1],
		[1, 2, 3, 2, 5, 4],
		[0, 2, 2, 4, 4, 3],
	],
];
const SKEWB_COLOR_TO_SOLVER = [0, 3, 1, 5, 2, 4];
const SKEWB_FIXED_CORNERS = [
	[
		[0, 4],
		[1, 1],
		[2, 2],
	],
	[
		[0, 1],
		[4, 1],
		[5, 2],
	],
	[
		[3, 1],
		[4, 4],
		[2, 3],
	],
	[
		[3, 4],
		[1, 4],
		[5, 3],
	],
];
const SKEWB_FREE_CORNERS = [
	[
		[0, 3],
		[2, 1],
		[4, 2],
	],
	[
		[0, 2],
		[5, 1],
		[1, 2],
	],
	[
		[3, 2],
		[2, 4],
		[1, 3],
	],
	[
		[3, 3],
		[5, 4],
		[4, 3],
	],
];
const SKEWB_CENTERS = [0, 2, 4, 1, 5, 3];
const SKEWB_FREE_PERM_MAP = [-1, -1, -1, 0, -1, -1, -1, 1, -1, 2, -1, 3];
const SKEWB_JAAP_FACES = [
	[3, [0, 2, 4, 1, 3]],
	[5, [0, 4, 3, 2, 1]],
	[4, [0, 4, 3, 2, 1]],
	[0, [0, 3, 1, 4, 2]],
	[2, [0, 4, 3, 2, 1]],
	[1, [0, 4, 3, 2, 1]],
] as const;

function skewbTwist(image: number[][], corner: number[][]): number {
	return corner.findIndex(([face, sticker]) => image[face][sticker] % 3 === 0);
}

export function applySkewbScramble(scramble: string): SkewbState {
	const image = Array.from({length: 6}, (_, face) => new Array<number>(5).fill(face));

	for (const move of splitMoves(scramble)) {
		const axis = 'RULB'.indexOf(move[0]);
		if (axis === -1 || !/^[RULB]'?$/.test(move)) {
			throw new Error(`Invalid Skewb move: ${move}`);
		}
		for (let i = 0; i < (move.endsWith("'") ? 2 : 1); i++) {
			cycleThree(image, SKEWB_TURNS[axis]);
		}
	}

	const orbitOrientation = SKEWB_FIXED_CORNERS.reduce(
		(sum, corner) => sum + skewbTwist(image, corner),
		0,
	);
	const correction = [3, 5, 4, 0, 2, 1];
	for (let i = 0; i < orbitOrientation % 3; i++) {
		for (const [a, b, c] of [
			[0, 4, 2],
			[1, 5, 3],
		]) {
			const temp = correction[a];
			correction[a] = correction[b];
			correction[b] = correction[c];
			correction[c] = temp;
		}
	}

	const jaap = SKEWB_JAAP_FACES.map(([face, stickers]) =>
		stickers.map((sticker) => correction[image[face][sticker]]),
	);

	const centerPerm = SKEWB_CENTERS.map((face) => SKEWB_COLOR_TO_SOLVER[jaap[face][0]]);
	const fixedTwist = SKEWB_FIXED_CORNERS.map((corner) => skewbTwist(jaap, corner));
	const freeTwist = SKEWB_FREE_CORNERS.map((corner) => skewbTwist(jaap, corner));
	const freePerm = SKEWB_FREE_CORNERS.map(
		(corner) =>
			SKEWB_FREE_PERM_MAP[
				corner.reduce(
					(sum, [face, sticker]) => sum + SKEWB_COLOR_TO_SOLVER[jaap[face][sticker]],
					0,
				)
			],
	);

	let cornerPerm = 0;
	let val = 0x3210;
	for (let i = 0; i < 2; i++) {
		const v = freePerm[i] << 2;
		cornerPerm = (4 - i) * cornerPerm + ((val >> v) & 0xf);
		val -= 0x1110 << v;
	}

	return {
		perm: packCenterPerm(centerPerm) * 12 + cornerPerm,
		twist: packSkewbCornerOrient(freeTwist, fixedTwist),
	};
}

const SQUARE1_SOLVED = [
	0, 0, 1, 2, 2, 3, 4, 4, 5, 6, 6, 7, 8, 9, 9, 10, 11, 11, 12, 13, 13, 14, 15, 15,
];
const SQUARE1_PIECE_MAP = [3, 2, 1, 0, 7, 6, 5, 4, 10, 11, 8, 9, 14, 15, 12, 13];
const SQUARE1_POSITION_MAP = [
	5, 4, 3, 2, 1, 0, 11, 10, 9, 8, 7, 6, 17, 16, 15, 14, 13, 12, 23, 22, 21, 20, 19, 18,
];

export function applySquare1Scramble(scramble: string): Square1Cube {
	let pieces = SQUARE1_SOLVED.slice();
	let sliceSolved = true;

	const canSlash = () =>
		pieces[0] !== pieces[11] &&
		pieces[6] !== pieces[5] &&
		pieces[12] !== pieces[23] &&
		pieces[18] !== pieces[17];

	for (const move of scramble.match(/\([^)]*\)|\//g) ?? []) {
		if (move === '/') {
			if (!canSlash()) {
				throw new Error('Square-1 scramble slices through a corner');
			}
			for (let i = 0; i < 6; i++) {
				const temp = pieces[i + 12];
				pieces[i + 12] = pieces[i + 6];
				pieces[i + 6] = temp;
			}
			sliceSolved = !sliceSolved;
			continue;
		}

		const match = /^\((-?\d+),(-?\d+)\)$/.exec(move);
		if (!match) {
			throw new Error(`Invalid Square-1 move: ${move}`);
		}
		const top = ((-Number(match[1]) % 12) + 12) % 12;
		const bottom = ((-Number(match[2]) % 12) + 12) % 12;
		pieces = pieces.map((_, i) =>
			i < 12 ? pieces[(top + i) % 12] : pieces[12 + ((bottom + i - 12) % 12)],
		);
	}

	const cube = new Square1Cube();
	pieces.forEach((piece, i) => cube.setPiece(SQUARE1_POSITION_MAP[i], SQUARE1_PIECE_MAP[piece]));
	cube.setPiece(24, sliceSolved ? 0 : 1);
	return cube;
}
