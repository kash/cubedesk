import {Random, randomPermutation} from '@/util/scramble/random';
import {initFull, INVERSE_SOLUTION, Search} from 'min2phase.js';

const MAX_SCRAMBLE_LENGTH = 21;
const MIN_DISTANCE = 2;
const PROBE_MAX = 1e9;
const PROBE_MIN = 500;
const FACES = 'URFDLB';
const SOLVED = FACES.split('')
	.map((face) => face.repeat(9))
	.join('');

const CORNER_FACELET = [
	[8, 9, 20],
	[6, 18, 38],
	[0, 36, 47],
	[2, 45, 11],
	[29, 26, 15],
	[27, 44, 24],
	[33, 53, 42],
	[35, 17, 51],
];
const EDGE_FACELET = [
	[5, 10],
	[7, 19],
	[3, 37],
	[1, 46],
	[32, 16],
	[28, 25],
	[30, 43],
	[34, 52],
	[23, 12],
	[21, 41],
	[50, 39],
	[48, 14],
];

const ORIENTATION_U_MOVES = ['', 'Rw', 'Rw2', "Rw'", 'Fw', "Fw'"];
const ORIENTATION_F_MOVES = ['', 'Uw', 'Uw2', "Uw'"];

let search: InstanceType<typeof Search> | null = null;

function getSearch() {
	if (!search) {
		initFull();
		search = new Search();
	}
	return search;
}

function permutationParity(permutation: number[]): number {
	let parity = 0;
	for (let i = 0; i < permutation.length; i++) {
		for (let j = i + 1; j < permutation.length; j++) {
			if (permutation[i] > permutation[j]) {
				parity ^= 1;
			}
		}
	}
	return parity;
}

function randomOrientations(random: Random, count: number, base: number): number[] {
	const orientations: number[] = [];
	let sum = 0;
	for (let i = 0; i < count - 1; i++) {
		const orientation = random.int(base);
		orientations.push(orientation);
		sum += orientation;
	}
	orientations.push((base - (sum % base)) % base);
	return orientations;
}

function toFacelets(cp: number[], co: number[], ep: number[], eo: number[]): string {
	const facelets = SOLVED.split('');

	for (let c = 0; c < 8; c++) {
		for (let n = 0; n < 3; n++) {
			facelets[CORNER_FACELET[c][(n + co[c]) % 3]] =
				FACES[Math.floor(CORNER_FACELET[cp[c]][n] / 9)];
		}
	}
	for (let e = 0; e < 12; e++) {
		for (let n = 0; n < 2; n++) {
			facelets[EDGE_FACELET[e][(n + eo[e]) % 2]] =
				FACES[Math.floor(EDGE_FACELET[ep[e]][n] / 9)];
		}
	}

	return facelets.join('');
}

function randomFacelets(random: Random): string {
	const cp = randomPermutation(random, 8);
	let ep = randomPermutation(random, 12);
	while (permutationParity(ep) !== permutationParity(cp)) {
		ep = randomPermutation(random, 12);
	}

	return toFacelets(cp, randomOrientations(random, 8, 3), ep, randomOrientations(random, 12, 2));
}

function solvableWithin(facelets: string, maxLength: number): boolean {
	if (facelets === SOLVED) {
		return true;
	}
	return !getSearch().solution(facelets, maxLength, PROBE_MAX, 0, 0).startsWith('Error');
}

function cleanMoves(moves: string): string {
	return moves.trim().split(/\s+/).filter(Boolean).join(' ');
}

export function solveCube333Facelets(facelets: string): string {
	if (facelets === SOLVED) {
		return '';
	}

	const solution = getSearch().solution(facelets, MAX_SCRAMBLE_LENGTH, 1000000, PROBE_MIN, 0);
	if (solution.startsWith('Error')) {
		throw new Error(`3x3 solver failed: ${solution}`);
	}
	return cleanMoves(solution);
}

function generate(random: Random, restrictedAxis?: number): {scramble: string; facelets: string} {
	for (;;) {
		const facelets = randomFacelets(random);
		if (solvableWithin(facelets, MIN_DISTANCE - 1)) {
			continue;
		}

		const scramble = getSearch().solution(
			facelets,
			MAX_SCRAMBLE_LENGTH,
			PROBE_MAX,
			PROBE_MIN,
			INVERSE_SOLUTION,
			restrictedAxis,
		);
		if (scramble.startsWith('Error')) {
			throw new Error(`3x3 solver failed: ${scramble}`);
		}
		return {scramble: cleanMoves(scramble), facelets};
	}
}

export function generateCube333(random: Random): {scramble: string; facelets: string} {
	return generate(random);
}

export function generateCube333Blind(random: Random): {
	scramble: string;
	facelets: string;
	orientation: string[];
} {
	const index = random.int(ORIENTATION_U_MOVES.length * ORIENTATION_F_MOVES.length);
	const orientation = [
		ORIENTATION_U_MOVES[Math.floor(index / ORIENTATION_F_MOVES.length)],
		ORIENTATION_F_MOVES[index % ORIENTATION_F_MOVES.length],
	].filter(Boolean);

	const restrictedAxis = orientation.length ? 'URF'.indexOf(orientation[0][0]) : undefined;
	const {scramble, facelets} = generate(random, restrictedAxis);

	return {scramble: [scramble, ...orientation].join(' '), facelets, orientation};
}
