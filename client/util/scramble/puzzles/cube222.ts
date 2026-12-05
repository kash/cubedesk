// Ported from TwoByTwoSolver in TNoodle (https://github.com/thewca/tnoodle-lib), GPL-3.0.
import {Random} from '@/util/scramble/random';

const N_PERM = 5040;
const N_ORIENT = 729;
const N_MOVES = 9;
const MAX_LENGTH = 20;
const SCRAMBLE_LENGTH = 11;
const MIN_DISTANCE = 4;
const NO_COST = 42424242;

const MOVE_TO_STRING = ['U', 'U2', "U'", 'R', 'R2', "R'", 'F', 'F2', "F'"];
const INVERSE_MOVE_TO_STRING = ["U'", 'U2', 'U', "R'", 'R2', 'R', "F'", 'F2', 'F'];
const FACT = [1, 1, 2, 6, 24, 120, 720];

const COST_U = 8;
const COST_U_LOW = 20;
const COST_U2 = 10;
const COST_U3 = 7;
const COST_R = 6;
const COST_R2 = 10;
const COST_R3 = 6;
const COST_F = 10;
const COST_F2 = 30;
const COST_F3 = 19;
const COST_REGRIP = 20;

export interface Cube222State {
	permutation: number;
	orientation: number;
}

interface Tables {
	movePerm: Uint16Array;
	moveOrient: Uint16Array;
	prunPerm: Int8Array;
	prunOrient: Int8Array;
}

export function packPerm(cubies: number[]): number {
	let idx = 0;
	let val = 0x6543210;
	for (let i = 0; i < 6; i++) {
		const v = (cubies[i] & 0x7) << 2;
		idx = (7 - i) * idx + ((val >> v) & 0x7);
		val -= 0x1111110 << v;
	}
	return idx;
}

function unpackPerm(perm: number, cubies: number[]) {
	let val = 0x6543210;
	for (let i = 0; i < 6; i++) {
		const p = FACT[6 - i];
		let v = Math.floor(perm / p);
		perm -= v * p;
		v <<= 2;
		cubies[i] = (val >> v) & 0x7;
		const m = (1 << v) - 1;
		val = (val & m) + ((val >> 4) & ~m);
	}
	cubies[6] = val;
}

export function packOrient(cubies: number[]): number {
	let ori = 0;
	for (let i = 0; i < 6; i++) {
		ori = 3 * ori + (cubies[i] >> 3);
	}
	return ori;
}

function unpackOrient(ori: number, cubies: number[]) {
	let sumOri = 0;
	for (let i = 5; i >= 0; i--) {
		cubies[i] = (ori % 3) << 3;
		sumOri += ori % 3;
		ori = Math.floor(ori / 3);
	}
	cubies[6] = ((42424242 - sumOri) % 3) << 3;
}

function cycle(cubies: number[], a: number, b: number, c: number, d: number, times: number) {
	for (let t = 0; t < times; t++) {
		const temp = cubies[d];
		cubies[d] = cubies[c];
		cubies[c] = cubies[b];
		cubies[b] = cubies[a];
		cubies[a] = temp;
	}
}

function cycleAndOrient(
	cubies: number[],
	a: number,
	b: number,
	c: number,
	d: number,
	times: number,
) {
	for (let t = 0; t < times; t++) {
		const temp = cubies[d];
		cubies[d] = (cubies[c] + 8) % 24;
		cubies[c] = (cubies[b] + 16) % 24;
		cubies[b] = (cubies[a] + 8) % 24;
		cubies[a] = (temp + 16) % 24;
	}
}

function moveCubies(cubies: number[], move: number) {
	const face = Math.floor(move / 3);
	const times = (move % 3) + 1;
	if (face === 0) {
		cycle(cubies, 1, 3, 2, 0, times);
	} else if (face === 1) {
		cycleAndOrient(cubies, 0, 2, 6, 4, times);
	} else {
		cycleAndOrient(cubies, 1, 0, 4, 5, times);
	}
}

function buildPruning(moveTable: Uint16Array, size: number): Int8Array {
	const prun = new Int8Array(size).fill(-1);
	prun[0] = 0;
	let done = 1;
	for (let length = 0; done < size; length++) {
		for (let state = 0; state < size; state++) {
			if (prun[state] !== length) {
				continue;
			}
			for (let move = 0; move < N_MOVES; move++) {
				const next = moveTable[state * N_MOVES + move];
				if (prun[next] === -1) {
					prun[next] = length + 1;
					done++;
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

	const movePerm = new Uint16Array(N_PERM * N_MOVES);
	const moveOrient = new Uint16Array(N_ORIENT * N_MOVES);
	const cubies1 = new Array<number>(7).fill(0);

	for (let perm = 0; perm < N_PERM; perm++) {
		unpackPerm(perm, cubies1);
		for (let move = 0; move < N_MOVES; move++) {
			const cubies2 = cubies1.slice();
			moveCubies(cubies2, move);
			movePerm[perm * N_MOVES + move] = packPerm(cubies2);
		}
	}

	for (let orient = 0; orient < N_ORIENT; orient++) {
		unpackOrient(orient, cubies1);
		for (let move = 0; move < N_MOVES; move++) {
			const cubies2 = cubies1.slice();
			moveCubies(cubies2, move);
			moveOrient[orient * N_MOVES + move] = packOrient(cubies2);
		}
	}

	tables = {
		movePerm,
		moveOrient,
		prunPerm: buildPruning(movePerm, N_PERM),
		prunOrient: buildPruning(moveOrient, N_ORIENT),
	};
	return tables;
}

function computeCost(solution: number[], index: number, cost: number, grip: number): number {
	if (index < 0) {
		return cost;
	}

	const next = index - 1;
	switch (solution[index]) {
		case 0:
			return computeCost(solution, next, cost + COST_U3, grip);
		case 1:
			return computeCost(solution, next, cost + COST_U2, grip);
		case 2:
			if (grip === 0) {
				return computeCost(solution, next, cost + COST_U, 0);
			} else if (grip === -1) {
				return Math.min(
					computeCost(solution, next, cost + COST_REGRIP + COST_U, 0),
					computeCost(solution, next, cost + COST_U_LOW, grip),
				);
			}
			return computeCost(solution, next, cost + COST_REGRIP + COST_U, 0);
		case 3:
			if (grip > -1) {
				return computeCost(solution, next, cost + COST_R3, grip - 1);
			}
			return computeCost(solution, next, cost + COST_REGRIP + COST_R3, -1);
		case 4:
			if (grip !== 0) {
				return computeCost(solution, next, cost + COST_R2, -grip);
			}
			return Math.min(
				computeCost(solution, next, cost + COST_REGRIP + COST_R2, -1),
				computeCost(solution, next, cost + COST_REGRIP + COST_R2, 1),
			);
		case 5:
			if (grip < 1) {
				return computeCost(solution, next, cost + COST_R, grip + 1);
			}
			return computeCost(solution, next, cost + COST_REGRIP + COST_R, 1);
		case 6:
			if (grip !== 0) {
				return computeCost(solution, next, cost + COST_F3, grip);
			}
			return Math.min(
				computeCost(solution, next, cost + COST_REGRIP + COST_F3, -1),
				computeCost(solution, next, cost + COST_REGRIP + COST_F3, 1),
			);
		case 7:
			if (grip === -1) {
				return computeCost(solution, next, cost + COST_F2, -1);
			}
			return computeCost(solution, next, cost + COST_REGRIP + COST_F2, -1);
		default:
			if (grip === -1) {
				return computeCost(solution, next, cost + COST_F, -1);
			}
			return computeCost(solution, next, cost + COST_REGRIP + COST_F, -1);
	}
}

function search(
	t: Tables,
	perm: number,
	orient: number,
	depth: number,
	length: number,
	lastMove: number,
	solution: number[],
	bestSolution: number[],
): boolean {
	if (length === 0) {
		if (perm !== 0 || orient !== 0) {
			return false;
		}

		const cost = computeCost(solution, depth - 1, 0, 0);
		if (cost < bestSolution[depth]) {
			for (let i = 0; i < depth; i++) {
				bestSolution[i] = solution[i];
			}
			bestSolution[depth] = cost;
		}
		return true;
	}

	if (t.prunPerm[perm] > length || t.prunOrient[orient] > length) {
		return false;
	}

	let found = false;
	for (let move = 0; move < N_MOVES; move++) {
		if (Math.floor(move / 3) === Math.floor(lastMove / 3)) {
			continue;
		}

		solution[depth] = move;
		const next = search(
			t,
			t.movePerm[perm * N_MOVES + move],
			t.moveOrient[orient * N_MOVES + move],
			depth + 1,
			length - 1,
			move,
			solution,
			bestSolution,
		);
		found = found || next;
	}
	return found;
}

function solve(
	state: Cube222State,
	desiredLength: number,
	exactLength: boolean,
	inverse: boolean,
): string | null {
	const t = getTables();
	const solution = new Array<number>(MAX_LENGTH).fill(0);
	const bestSolution = new Array<number>(MAX_LENGTH + 1).fill(0);
	let found = false;
	let length = exactLength ? desiredLength : 0;

	while (length <= desiredLength) {
		bestSolution[length] = NO_COST;
		if (
			search(t, state.permutation, state.orientation, 0, length, 42, solution, bestSolution)
		) {
			found = true;
			break;
		}
		length++;
	}

	if (!found) {
		return null;
	}

	const moves: string[] = [];
	if (inverse) {
		for (let i = length - 1; i >= 0; i--) {
			moves.push(INVERSE_MOVE_TO_STRING[bestSolution[i]]);
		}
	} else {
		for (let i = 0; i < length; i++) {
			moves.push(MOVE_TO_STRING[bestSolution[i]]);
		}
	}
	return moves.join(' ');
}

export function solveCube222In(state: Cube222State, length: number): string | null {
	return solve(state, length, false, false);
}

export function generateCube222(random: Random): {scramble: string; state: Cube222State} {
	for (;;) {
		const state: Cube222State = {
			permutation: random.int(N_PERM),
			orientation: random.int(N_ORIENT),
		};

		if (solveCube222In(state, MIN_DISTANCE - 1) !== null) {
			continue;
		}

		const scramble = solve(state, SCRAMBLE_LENGTH, true, true);
		if (scramble === null) {
			throw new Error('No 2x2 scramble of the required length');
		}
		return {scramble, state};
	}
}
