// Ported from PyraminxSolver in TNoodle (https://github.com/thewca/tnoodle-lib), GPL-3.0.
import {Random} from '@/util/scramble/random';

const N_EDGE_PERM = 720;
const N_EDGE_ORIENT = 32;
const N_CORNER_ORIENT = 81;
const N_ORIENT = N_EDGE_ORIENT * N_CORNER_ORIENT;
const N_TIPS = 81;
const N_MOVES = 8;
const MAX_LENGTH = 20;
const SCRAMBLE_LENGTH = 11;
const MIN_DISTANCE = 6;

const MOVE_TO_STRING = ['U', "U'", 'L', "L'", 'R', "R'", 'B', "B'"];
const INVERSE_MOVE_TO_STRING = ["U'", 'U', "L'", 'L', "R'", 'R', "B'", 'B'];
const TIP_TO_STRING = ['u', "u'", 'l', "l'", 'r', "r'", 'b', "b'"];
const INVERSE_TIP_TO_STRING = ["u'", 'u', "l'", 'l', "r'", 'r', "b'", 'b'];
const FACT = [1, 1, 2, 6, 24, 120, 720];

export interface PyraminxState {
	edgePerm: number;
	edgeOrient: number;
	cornerOrient: number;
	tips: number;
}

interface Tables {
	moveEdgePerm: Uint16Array;
	moveEdgeOrient: Uint8Array;
	moveCornerOrient: Uint8Array;
	prunPerm: Int8Array;
	prunOrient: Int8Array;
}

export function packEdgePerm(edges: number[]): number {
	let idx = 0;
	let val = 0x543210;
	for (let i = 0; i < 5; i++) {
		const v = (edges[i] & 0x7) << 2;
		idx = (6 - i) * idx + ((val >> v) & 0x7);
		val -= 0x111110 << v;
	}
	return idx;
}

function unpackEdgePerm(perm: number, edges: number[]) {
	let val = 0x543210;
	for (let i = 0; i < 5; i++) {
		const p = FACT[5 - i];
		let v = Math.floor(perm / p);
		perm -= v * p;
		v <<= 2;
		edges[i] = (val >> v) & 0x7;
		const m = (1 << v) - 1;
		val = (val & m) + ((val >> 4) & ~m);
	}
	edges[5] = val;
}

export function packEdgeOrient(edges: number[]): number {
	let ori = 0;
	for (let i = 0; i < 5; i++) {
		ori = 2 * ori + (edges[i] >> 3);
	}
	return ori;
}

function unpackEdgeOrient(ori: number, edges: number[]) {
	let sumOri = 0;
	for (let i = 4; i >= 0; i--) {
		edges[i] = (ori & 1) << 3;
		sumOri ^= ori & 1;
		ori >>= 1;
	}
	edges[5] = sumOri << 3;
}

export function packCornerOrient(corners: number[]): number {
	let ori = 0;
	for (let i = 0; i < 4; i++) {
		ori = 3 * ori + corners[i];
	}
	return ori;
}

function unpackCornerOrient(ori: number, corners: number[]) {
	for (let i = 3; i >= 0; i--) {
		corners[i] = ori % 3;
		ori = Math.floor(ori / 3);
	}
}

function cycleAndOrient(edges: number[], a: number, b: number, c: number, times: number) {
	for (let t = 0; t < times; t++) {
		const temp = edges[c];
		edges[c] = (edges[b] + 8) % 16;
		edges[b] = (edges[a] + 8) % 16;
		edges[a] = temp;
	}
}

function moveEdges(edges: number[], move: number) {
	const face = move >> 1;
	const times = (move % 2) + 1;
	if (face === 0) {
		cycleAndOrient(edges, 5, 3, 1, times);
	} else if (face === 1) {
		cycleAndOrient(edges, 2, 1, 0, times);
	} else if (face === 2) {
		cycleAndOrient(edges, 0, 3, 4, times);
	} else {
		cycleAndOrient(edges, 2, 4, 5, times);
	}
}

function moveCorners(corners: number[], move: number) {
	const face = move >> 1;
	const times = (move % 2) + 1;
	corners[face] = (corners[face] + times) % 3;
}

let tables: Tables | null = null;

function getTables(): Tables {
	if (tables) {
		return tables;
	}

	const moveEdgePerm = new Uint16Array(N_EDGE_PERM * N_MOVES);
	const moveEdgeOrient = new Uint8Array(N_EDGE_ORIENT * N_MOVES);
	const moveCornerOrient = new Uint8Array(N_CORNER_ORIENT * N_MOVES);
	const edges1 = new Array<number>(6).fill(0);
	const corners1 = new Array<number>(4).fill(0);

	for (let perm = 0; perm < N_EDGE_PERM; perm++) {
		unpackEdgePerm(perm, edges1);
		for (let move = 0; move < N_MOVES; move++) {
			const edges2 = edges1.slice();
			moveEdges(edges2, move);
			moveEdgePerm[perm * N_MOVES + move] = packEdgePerm(edges2);
		}
	}

	for (let orient = 0; orient < N_EDGE_ORIENT; orient++) {
		unpackEdgeOrient(orient, edges1);
		for (let move = 0; move < N_MOVES; move++) {
			const edges2 = edges1.slice();
			moveEdges(edges2, move);
			moveEdgeOrient[orient * N_MOVES + move] = packEdgeOrient(edges2);
		}
	}

	for (let orient = 0; orient < N_CORNER_ORIENT; orient++) {
		unpackCornerOrient(orient, corners1);
		for (let move = 0; move < N_MOVES; move++) {
			const corners2 = corners1.slice();
			moveCorners(corners2, move);
			moveCornerOrient[orient * N_MOVES + move] = packCornerOrient(corners2);
		}
	}

	const prunPerm = new Int8Array(N_EDGE_PERM).fill(-1);
	prunPerm[0] = 0;
	let done = 1;
	for (let length = 0; done < N_EDGE_PERM / 2; length++) {
		for (let perm = 0; perm < N_EDGE_PERM; perm++) {
			if (prunPerm[perm] !== length) {
				continue;
			}
			for (let move = 0; move < N_MOVES; move++) {
				const next = moveEdgePerm[perm * N_MOVES + move];
				if (prunPerm[next] === -1) {
					prunPerm[next] = length + 1;
					done++;
				}
			}
		}
	}

	const prunOrient = new Int8Array(N_ORIENT).fill(-1);
	prunOrient[0] = 0;
	done = 1;
	for (let length = 0; done < N_ORIENT; length++) {
		for (let orient = 0; orient < N_ORIENT; orient++) {
			if (prunOrient[orient] !== length) {
				continue;
			}
			for (let move = 0; move < N_MOVES; move++) {
				const edgeOrient = moveEdgeOrient[(orient % N_EDGE_ORIENT) * N_MOVES + move];
				const cornerOrient =
					moveCornerOrient[Math.floor(orient / N_EDGE_ORIENT) * N_MOVES + move];
				const next = cornerOrient * N_EDGE_ORIENT + edgeOrient;
				if (prunOrient[next] === -1) {
					prunOrient[next] = length + 1;
					done++;
				}
			}
		}
	}

	tables = {moveEdgePerm, moveEdgeOrient, moveCornerOrient, prunPerm, prunOrient};
	return tables;
}

function search(
	t: Tables,
	edgePerm: number,
	edgeOrient: number,
	cornerOrient: number,
	depth: number,
	length: number,
	lastMove: number,
	solution: number[],
	random: Random,
): boolean {
	if (length === 0) {
		return edgePerm === 0 && edgeOrient === 0 && cornerOrient === 0;
	}

	if (
		t.prunPerm[edgePerm] > length ||
		t.prunOrient[cornerOrient * N_EDGE_ORIENT + edgeOrient] > length
	) {
		return false;
	}

	const offset = random.int(N_MOVES);
	for (let i = 0; i < N_MOVES; i++) {
		const move = (i + offset) % N_MOVES;
		if (move >> 1 === lastMove >> 1) {
			continue;
		}

		const found = search(
			t,
			t.moveEdgePerm[edgePerm * N_MOVES + move],
			t.moveEdgeOrient[edgeOrient * N_MOVES + move],
			t.moveCornerOrient[cornerOrient * N_MOVES + move],
			depth + 1,
			length - 1,
			move,
			solution,
			random,
		);
		if (found) {
			solution[depth] = move;
			return true;
		}
	}
	return false;
}

function unsolvedTips(state: PyraminxState): number {
	const tips = [0, 0, 0, 0];
	unpackCornerOrient(state.tips, tips);
	return tips.filter((tip) => tip > 0).length;
}

function solve(
	state: PyraminxState,
	desiredLength: number,
	exactLength: boolean,
	inverse: boolean,
	includingTips: boolean,
	random: Random,
): string | null {
	const t = getTables();
	const solution = new Array<number>(MAX_LENGTH).fill(0);
	if (includingTips) {
		desiredLength -= unsolvedTips(state);
	}

	let found = false;
	let length = exactLength ? desiredLength : 0;
	while (length <= desiredLength) {
		if (
			search(
				t,
				state.edgePerm,
				state.edgeOrient,
				state.cornerOrient,
				0,
				length,
				42,
				solution,
				random,
			)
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
			moves.push(INVERSE_MOVE_TO_STRING[solution[i]]);
		}
	} else {
		for (let i = 0; i < length; i++) {
			moves.push(MOVE_TO_STRING[solution[i]]);
		}
	}

	const tips = [0, 0, 0, 0];
	unpackCornerOrient(state.tips, tips);
	for (let tip = 0; tip < 4; tip++) {
		const dir = tips[tip];
		if (dir > 0) {
			moves.push((inverse ? TIP_TO_STRING : INVERSE_TIP_TO_STRING)[tip * 2 + dir - 1]);
		}
	}

	return moves.join(' ');
}

export function solvePyraminxIn(
	state: PyraminxState,
	length: number,
	random: Random,
): string | null {
	return solve(state, length, false, false, true, random);
}

export function generatePyraminx(random: Random): {scramble: string; state: PyraminxState} {
	const t = getTables();

	for (;;) {
		let edgePerm = random.int(N_EDGE_PERM);
		while (t.prunPerm[edgePerm] === -1) {
			edgePerm = random.int(N_EDGE_PERM);
		}

		const state: PyraminxState = {
			edgePerm,
			edgeOrient: random.int(N_EDGE_ORIENT),
			cornerOrient: random.int(N_CORNER_ORIENT),
			tips: random.int(N_TIPS),
		};

		const scramble = solve(state, SCRAMBLE_LENGTH, true, true, false, random);
		if (scramble === null) {
			throw new Error('No Pyraminx scramble of the required length');
		}

		if (solvePyraminxIn(state, MIN_DISTANCE - 1, random) === null) {
			return {scramble, state};
		}
	}
}
