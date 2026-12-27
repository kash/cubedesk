import {Random, randomPermutation} from '@/util/scramble/random';
import {
	Cubies,
	moves,
	notation,
	permutationParity,
	readCube,
	SOLVED,
	toFacelets,
} from './cube333/cubies';
import {solve} from './cube333/search';

const NEAR_SOLVED = new Set([SOLVED, ...moves.map(toFacelets)]);
const ORIENTATION_U_MOVES = ['', 'Rw', 'Rw2', "Rw'", 'Fw', "Fw'"];
const ORIENTATION_F_MOVES = ['', 'Uw', 'Uw2', "Uw'"];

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

function randomCube(random: Random): Cubies {
	const cp = randomPermutation(random, 8);
	let ep = randomPermutation(random, 12);
	while (permutationParity(ep) !== permutationParity(cp)) {
		ep = randomPermutation(random, 12);
	}

	return {cp, co: randomOrientations(random, 8, 3), ep, eo: randomOrientations(random, 12, 2)};
}

export function solveCube333Facelets(facelets: string): string {
	if (facelets === SOLVED) return '';
	return notation(solve(readCube(facelets)));
}

function generate(random: Random, restrictedAxis?: number): {scramble: string; facelets: string} {
	for (;;) {
		const cube = randomCube(random);
		const facelets = toFacelets(cube);
		if (NEAR_SOLVED.has(facelets)) continue;
		return {scramble: notation(solve(cube, restrictedAxis), true), facelets};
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
