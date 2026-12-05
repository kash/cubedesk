// Ported from SkewbSolver in TNoodle (https://github.com/thewca/tnoodle-lib), GPL-3.0.
import {Random} from '@/util/scramble/random';

const N_MOVES = 4;
const FACT = [1, 1, 1, 3, 12, 60, 360];
const TWIST_ORIENTATIONS = 2187;
const FREE_CORNER_PERM = FACT[4];
const CENTER_PERM = FACT[6];
const SKEWB_PERMUTATIONS = FREE_CORNER_PERM * CENTER_PERM;
const MAX_SOLUTION_LENGTH = 12;
const SCRAMBLE_LENGTH = 11;
const MIN_DISTANCE = 7;

const CORNER_PERM_MOVE = [
	[6, 5, 10, 1],
	[9, 7, 4, 2],
	[3, 11, 8, 0],
	[10, 1, 6, 5],
	[0, 8, 11, 3],
	[7, 9, 2, 4],
	[4, 2, 9, 7],
	[11, 3, 0, 8],
	[1, 10, 5, 6],
	[8, 0, 3, 11],
	[2, 4, 7, 9],
	[5, 6, 1, 10],
];
const ORI = [0, 1, 2, 0, 2, 1, 1, 2, 0, 2, 1, 0];

export interface SkewbState {
	perm: number;
	twist: number;
}

interface Tables {
	permMove: Uint16Array;
	twistMove: Uint16Array;
	permPrun: Int8Array;
	twistPrun: Int8Array;
}

export function packCenterPerm(centers: number[]): number {
	let idx = 0;
	let val = 0x543210;
	for (let i = 0; i < 4; i++) {
		const v = centers[i] << 2;
		idx = (6 - i) * idx + ((val >> v) & 0xf);
		val -= 0x111110 << v;
	}
	return idx;
}

export function packCornerOrient(freeCorners: number[], fixedCorners: number[]): number {
	let idx = 0;
	for (let i = 2; i >= 0; i--) {
		idx = idx * 3 + (freeCorners[i] % 3);
	}
	for (let i = 3; i >= 0; i--) {
		idx = idx * 3 + fixedCorners[i];
	}
	return idx;
}

function getPermMove(idx: number, move: number): number {
	let centerIndex = Math.floor(idx / FREE_CORNER_PERM);
	const cornerIndex = idx % FREE_CORNER_PERM;
	let val = 0x543210;
	let parity = 0;
	const centerPerm = [0, 0, 0, 0, 0, 0];

	for (let i = 0; i < 5; i++) {
		const p = FACT[5 - i];
		let v = Math.floor(centerIndex / p);
		centerIndex -= v * p;
		parity ^= v;
		v <<= 2;
		centerPerm[i] = (val >> v) & 0xf;
		const m = (1 << v) - 1;
		val = (val & m) + ((val >> 4) & ~m);
	}

	if ((parity & 1) === 0) {
		centerPerm[5] = val;
	} else {
		centerPerm[5] = centerPerm[4];
		centerPerm[4] = val;
	}

	let t: number;
	if (move === 0) {
		t = centerPerm[0];
		centerPerm[0] = centerPerm[1];
		centerPerm[1] = centerPerm[3];
		centerPerm[3] = t;
	} else if (move === 1) {
		t = centerPerm[0];
		centerPerm[0] = centerPerm[4];
		centerPerm[4] = centerPerm[2];
		centerPerm[2] = t;
	} else if (move === 2) {
		t = centerPerm[1];
		centerPerm[1] = centerPerm[2];
		centerPerm[2] = centerPerm[5];
		centerPerm[5] = t;
	} else {
		t = centerPerm[3];
		centerPerm[3] = centerPerm[5];
		centerPerm[5] = centerPerm[4];
		centerPerm[4] = t;
	}

	return packCenterPerm(centerPerm) * FREE_CORNER_PERM + CORNER_PERM_MOVE[cornerIndex][move];
}

function getTwistMove(idx: number, move: number): number {
	const fixedTwist = [0, 0, 0, 0];
	const twist = [0, 0, 0, 0];

	for (let i = 0; i < 4; i++) {
		fixedTwist[i] = idx % 3;
		idx = Math.floor(idx / 3);
	}
	for (let i = 0; i < 3; i++) {
		twist[i] = idx % 3;
		idx = Math.floor(idx / 3);
	}
	twist[3] = (6 - twist[0] - twist[1] - twist[2]) % 3;
	fixedTwist[move] = (fixedTwist[move] + 1) % 3;

	let t: number;
	if (move === 0) {
		t = twist[0];
		twist[0] = twist[2] + 2;
		twist[2] = twist[1] + 2;
		twist[1] = t + 2;
	} else if (move === 1) {
		t = twist[0];
		twist[0] = twist[1] + 2;
		twist[1] = twist[3] + 2;
		twist[3] = t + 2;
	} else if (move === 2) {
		t = twist[0];
		twist[0] = twist[3] + 2;
		twist[3] = twist[2] + 2;
		twist[2] = t + 2;
	} else {
		t = twist[1];
		twist[1] = twist[2] + 2;
		twist[2] = twist[3] + 2;
		twist[3] = t + 2;
	}

	return packCornerOrient(twist, fixedTwist);
}

function buildPruning(moveTable: Uint16Array, size: number): Int8Array {
	const prun = new Int8Array(size).fill(-1);
	prun[0] = 0;
	for (let length = 0; length < 6; length++) {
		for (let state = 0; state < size; state++) {
			if (prun[state] !== length) {
				continue;
			}
			for (let move = 0; move < N_MOVES; move++) {
				let next = state;
				for (let c = 0; c < 2; c++) {
					next = moveTable[next * N_MOVES + move];
					if (prun[next] === -1) {
						prun[next] = length + 1;
					}
				}
			}
		}
	}
	return prun;
}

let tables: Tables | null = null;

function getTables(): Tables {
	if (tables) {
		return tables;
	}

	const permMove = new Uint16Array(SKEWB_PERMUTATIONS * N_MOVES);
	const twistMove = new Uint16Array(TWIST_ORIENTATIONS * N_MOVES);
	for (let i = 0; i < SKEWB_PERMUTATIONS; i++) {
		for (let move = 0; move < N_MOVES; move++) {
			permMove[i * N_MOVES + move] = getPermMove(i, move);
		}
	}
	for (let i = 0; i < TWIST_ORIENTATIONS; i++) {
		for (let move = 0; move < N_MOVES; move++) {
			twistMove[i * N_MOVES + move] = getTwistMove(i, move);
		}
	}

	tables = {
		permMove,
		twistMove,
		permPrun: buildPruning(permMove, SKEWB_PERMUTATIONS),
		twistPrun: buildPruning(twistMove, TWIST_ORIENTATIONS),
	};
	return tables;
}

function search(
	t: Tables,
	depth: number,
	perm: number,
	twist: number,
	maxLength: number,
	lastMove: number,
	solution: number[],
	random: Random,
): number {
	if (maxLength === 0) {
		return perm === 0 && twist === 0 ? depth : -1;
	}

	if (t.permPrun[perm] > maxLength || t.twistPrun[twist] > maxLength) {
		return -1;
	}

	const offset = random.int(N_MOVES);
	for (let i = 0; i < N_MOVES; i++) {
		const move = (i + offset) % N_MOVES;
		if (move === lastMove) {
			continue;
		}

		let p = perm;
		let s = twist;
		for (let a = 0; a < 2; a++) {
			p = t.permMove[p * N_MOVES + move];
			s = t.twistMove[s * N_MOVES + move];
			const result = search(t, depth + 1, p, s, maxLength - 1, move, solution, random);
			if (result !== -1) {
				solution[depth] = move * 2 + a;
				return result;
			}
		}
	}
	return -1;
}

function solutionToMoves(solution: number[], length: number): string[] {
	const moveToString = ['L', 'R', 'B', 'U'];
	const moves: string[] = [];

	for (let i = 0; i < length; i++) {
		const axis = solution[i] >> 1;
		const pow = solution[i] & 1;
		if (axis === 2) {
			for (let p = 0; p <= pow; p++) {
				const temp = moveToString[0];
				moveToString[0] = moveToString[1];
				moveToString[1] = moveToString[3];
				moveToString[3] = temp;
			}
		}
		moves.push(moveToString[axis] + (pow === 1 ? "'" : ''));
	}

	return moves;
}

function solve(
	state: SkewbState,
	desiredLength: number,
	exactLength: boolean,
	inverse: boolean,
	random: Random,
): string | null {
	const t = getTables();
	const solution = new Array<number>(MAX_SOLUTION_LENGTH).fill(0);
	let solutionLength = -1;
	let length = exactLength ? desiredLength : 0;

	while (length <= desiredLength) {
		solutionLength = search(t, 0, state.perm, state.twist, length, -1, solution, random);
		if (solutionLength !== -1) {
			break;
		}
		length++;
	}

	if (solutionLength === -1) {
		return null;
	}

	const moves = solutionToMoves(solution, solutionLength);
	if (!inverse) {
		return moves.join(' ');
	}

	return moves
		.reverse()
		.map((move) => (move.endsWith("'") ? move.slice(0, -1) : `${move}'`))
		.join(' ');
}

export function solveSkewbIn(state: SkewbState, length: number, random: Random): string | null {
	return solve(state, length, false, false, random);
}

function isSkewbStateSolvable(state: SkewbState): boolean {
	const twist = state.twist;
	return (
		ORI[state.perm % 12] ===
		(twist + Math.floor(twist / 3) + Math.floor(twist / 9) + Math.floor(twist / 27)) % 3
	);
}

export function generateSkewb(random: Random): {scramble: string; state: SkewbState} {
	for (;;) {
		const state: SkewbState = {perm: random.int(SKEWB_PERMUTATIONS), twist: 0};
		do {
			state.twist = random.int(TWIST_ORIENTATIONS);
		} while (!isSkewbStateSolvable(state));

		const scramble = solve(state, SCRAMBLE_LENGTH, true, true, random);
		if (scramble === null) {
			throw new Error('No Skewb scramble of the required length');
		}

		if (solveSkewbIn(state, MIN_DISTANCE - 1, random) === null) {
			return {scramble, state};
		}
	}
}
