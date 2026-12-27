import {Random, randomPermutation} from '@/util/scramble/random';

interface Square1State {
	top: number[];
	bottom: number[];
	flipped: boolean;
}

type Turn = [number, number];
type Solution = (Turn | '/')[];

const SOLVED = {
	top: [0, 0, 1, 2, 2, 3, 4, 4, 5, 6, 6, 7],
	bottom: [8, 9, 9, 10, 11, 11, 12, 13, 13, 14, 15, 15],
	flipped: false,
};
const CORNERS = [0, 2, 4, 6, 9, 11, 13, 15];
const EDGES = [7, 1, 3, 5, 8, 10, 12, 14];
const HALF = (1 << 6) - 1;
const CUTS = 1 | (1 << 6);
const LAYER = (1 << 12) - 1;
const PARITY = 1 << 24;

function shapeOf({top, bottom}: Square1State) {
	const slots = top.concat(bottom);
	const pieces: number[] = [];
	let shape = 0;
	for (let i = 0; i < 24; i++) {
		if (slots[i] === slots[i - 1]) continue;
		shape |= 1 << i;
		for (const piece of pieces) {
			if (piece > slots[i]) shape ^= PARITY;
		}
		pieces.push(slots[i]);
	}
	return shape;
}

function bitCount(mask: number) {
	let n = 0;
	while (mask) {
		n++;
		mask &= mask - 1;
	}
	return n;
}

function sliceShape(shape: number) {
	const a = bitCount(shape & HALF);
	const b = bitCount((shape >> 6) & HALF);
	const c = bitCount((shape >> 12) & HALF);
	const odd = (a * c + b * (a + c)) & 1;
	const swap = (shape ^ (shape >> 12)) & HALF;
	return shape ^ swap ^ (swap << 12) ^ (odd * PARITY);
}

function layerTurns(mask: number) {
	const turns: {amount: number; mask: number; parity: number}[] = [];
	for (let amount = 0; amount < 12; amount++) {
		const moved = mask >> (12 - amount);
		const rotated = ((mask << amount) & LAYER) | moved;
		if ((rotated & CUTS) === CUTS) {
			const pieces = bitCount(moved);
			const odd = (pieces * (bitCount(mask) - pieces)) & 1;
			turns.push({amount, mask: rotated, parity: odd * PARITY});
		}
	}
	return turns;
}

interface Route {
	slices: number;
	top: number;
	bottom: number;
	next?: Route;
}

function buildShapes() {
	const layers = new Map<number, ReturnType<typeof layerTurns>>();
	function turns(mask: number) {
		let list = layers.get(mask);
		if (!list) {
			list = layerTurns(mask);
			layers.set(mask, list);
		}
		return list;
	}

	function forEachTurn(
		shape: number,
		visit: (next: number, top: number, bottom: number) => void,
	) {
		const lower = turns((shape >> 12) & LAYER);
		for (const top of turns(shape & LAYER)) {
			for (const bottom of lower) {
				const parity = (shape & PARITY) ^ top.parity ^ bottom.parity;
				visit(top.mask | (bottom.mask << 12) | parity, top.amount, bottom.amount);
			}
		}
	}

	const routes = new Map<number, Route>();
	forEachTurn(shapeOf(SOLVED), (shape) => routes.set(shape, {slices: 0, top: 0, bottom: 0}));
	for (const [shape, next] of routes) {
		forEachTurn(sliceShape(shape), (key, top, bottom) => {
			if (!routes.has(key)) {
				routes.set(key, {slices: next.slices + 1, top: -top, bottom: -bottom, next});
			}
		});
	}
	const shapes = Array.from(routes.keys()).filter((shape) => !(shape & PARITY));
	return {shapes, routes};
}

function randomState(random: Random, shapes: number[]): Square1State {
	const shape = shapes[random.int(shapes.length)];
	const corners = randomPermutation(random, 8);
	const edges = randomPermutation(random, 8);
	const slots: number[] = [];
	for (let i = 0; i < 24; i++) {
		if (!(shape & (1 << i))) {
			slots.push(slots[i - 1]);
		} else if (i < 23 && !(shape & (1 << (i + 1)))) {
			slots.push(CORNERS[corners.pop()!]);
		} else {
			slots.push(EDGES[edges.pop()!]);
		}
	}
	return {top: slots.slice(0, 12), bottom: slots.slice(12), flipped: !!random.int(2)};
}

function rotate(layer: number[], amount: number) {
	return layer.slice(-amount).concat(layer.slice(0, -amount));
}

function turnAndSlice(state: Square1State, upper: number, lower: number): Square1State {
	const top = rotate(state.top, upper);
	const bottom = rotate(state.bottom, lower);
	return {
		top: bottom.slice(0, 6).concat(top.slice(6)),
		bottom: top.slice(0, 6).concat(bottom.slice(6)),
		flipped: !state.flipped,
	};
}

function layerKey(layer: number[]) {
	const start = layer.indexOf(Math.min(...layer));
	return String.fromCharCode(...rotate(layer, -start));
}

function twoSlices(
	state: Square1State,
	visit: (position: string) => boolean,
	remaining = 2,
	near?: (state: Square1State, left: number) => boolean,
): boolean {
	if (near && !near(state, remaining)) return false;
	if (!remaining) return visit(layerKey(state.top) + layerKey(state.bottom));
	function aligned(layer: number[], i: number) {
		return layer[i] !== layer[(i + 11) % 12] && layer[(i + 6) % 12] !== layer[(i + 5) % 12];
	}
	for (let i = 0; i < 12; i++) {
		if (!aligned(state.top, i)) continue;
		for (let j = 0; j < 12; j++) {
			if (!aligned(state.bottom, j)) continue;
			if (twoSlices(turnAndSlice(state, -i, -j), visit, remaining - 1, near)) return true;
		}
	}
	return false;
}

function positionsFrom(state: Square1State) {
	const keys = new Set<string>();
	twoSlices(state, (key) => {
		keys.add(key);
		return false;
	});
	return keys;
}

function buildFilter(routes: Map<number, Route>) {
	const within = (after: number) => (state: Square1State, left: number) =>
		routes.get(shapeOf(state))!.slices <= left + after;
	const nearEven = within(2);
	const nearOdd = within(3);
	const even = positionsFrom(SOLVED);
	const odd = positionsFrom(turnAndSlice(SOLVED, 0, 0));
	return (state: Square1State, slices: number) => {
		if (slices > (state.flipped ? 5 : 4)) return false;
		if (!state.flipped) return twoSlices(state, (key) => even.has(key), 2, nearEven);
		return (
			twoSlices(state, (key) => odd.has(key), 2, nearOdd) ||
			twoSlices(turnAndSlice(state, 0, 0), (key) => even.has(key), 2, nearEven)
		);
	};
}

const PERMUTATIONS = 40320;
const SUBSETS = 70;

function exchange(pieces: number[], move: number) {
	const result = pieces.slice();
	for (let i = 0; i < 2; i++) {
		const a = ((move >> 2) + i) % 4;
		const b = 4 + ((move + i) % 4);
		result[a] = pieces[b];
		result[b] = pieces[a];
	}
	return result;
}

function edgeExchange(move: number) {
	if (move < 16) return move;
	return ((move + 4) & 12) | ((move + 1) & 3);
}

function relativePosition(cp: number, ep: number) {
	const angle = (((ep & 12) - (cp & 12) + 16) & 12) | (((ep & 3) - (cp & 3) + 4) & 3);
	return (cp >> 4) * PERMUTATIONS + (ep & ~15) + angle;
}

function canonicalMovePairs(swaps: Uint16Array) {
	const canonical = new Uint8Array(32 * 32);
	const seen = new Set<number>();
	for (let first = 0; first < 32; first++) {
		const corners = swaps[first & 15];
		const edges = swaps[edgeExchange(first)];
		for (let second = 0; second < 32; second++) {
			const cp = swaps[corners * 16 + (second & 15)];
			const ep = swaps[edges * 16 + edgeExchange(second)];
			const key = cp * PERMUTATIONS + ep;
			if (seen.has(key)) continue;
			seen.add(key);
			canonical[first * 32 + second] = 1;
		}
	}
	return canonical;
}

function threeSlicePositions(swaps: Uint16Array) {
	let level = new Set([0]);
	for (let depth = 0; depth < 3; depth++) {
		const next = new Set<number>();
		for (const key of level) {
			const cp = Math.floor(key / PERMUTATIONS) * 16;
			const ep = key % PERMUTATIONS;
			for (let move = 0; move < 32; move++) {
				const corners = swaps[cp * 16 + (move & 15)];
				const edges = swaps[ep * 16 + edgeExchange(move)];
				next.add(relativePosition(corners, edges));
			}
		}
		level = next;
	}
	return level;
}

function buildPermutations() {
	const ids = new Map<string, number>();
	const masks = new Map<number, number>();
	const representatives: number[][] = [];
	const subset = new Uint8Array(PERMUTATIONS / 16);
	const swaps = new Uint16Array(PERMUTATIONS * 16);
	const subsetSwaps = new Uint8Array(SUBSETS * 16);

	function register(pieces: number[]) {
		const current = ids.get(pieces.join(''));
		if (current !== undefined) return current;
		const id = representatives.length;
		representatives.push(pieces);
		const mask = pieces.reduce((mask, piece) => (mask << 1) | (piece >> 2), 0);
		if (!masks.has(mask)) masks.set(mask, masks.size);
		subset[id] = masks.get(mask)!;
		for (let angle = 0; angle < 16; angle++) {
			const renamed = pieces.map((piece) => {
				const turn = piece < 4 ? angle >> 2 : angle & 3;
				return (piece & 4) | ((piece + turn) & 3);
			});
			ids.set(renamed.join(''), id * 16 + angle);
		}
		return id * 16;
	}

	register([0, 1, 2, 3, 4, 5, 6, 7]);
	for (const [id, pieces] of representatives.entries()) {
		for (let move = 0; move < 16; move++) {
			const next = register(exchange(pieces, move));
			subsetSwaps[subset[id] * 16 + move] = subset[next >> 4];
			for (let angle = 0; angle < 16; angle++) {
				const upper = ((next & 12) + (angle & 12)) & 12;
				const lower = (next + angle) & 3;
				swaps[(id * 16 + angle) * 16 + move] = (next & ~15) | upper | lower;
			}
		}
	}

	function distances(edges: boolean) {
		const size = (PERMUTATIONS / 16) * SUBSETS * 2;
		const distance = new Uint8Array(size).fill(255);
		const queue = new Uint32Array(size);
		distance[0] = 0;
		let end = 1;
		for (let i = 0; i < end; i++) {
			const key = queue[i];
			const perm = Math.floor(key / (SUBSETS * 2));
			const mask = (key >> 1) % SUBSETS;
			for (let move = 0; move < 32; move++) {
				const corner = move & 15;
				const edge = edgeExchange(move);
				const next = swaps[perm * 256 + (edges ? edge : corner)] >> 4;
				const nextMask = subsetSwaps[mask * 16 + (edges ? corner : edge)];
				const dest = (next * SUBSETS + nextMask) * 2 + (1 - (key & 1));
				if (distance[dest] !== 255) continue;
				distance[dest] = distance[key] + 1;
				queue[end++] = dest;
			}
		}
		return distance;
	}

	return {
		ids,
		subset,
		swaps,
		canonical: canonicalMovePairs(swaps),
		endgame: threeSlicePositions(swaps),
		corners: distances(false),
		edges: distances(true),
	};
}

function solveSquare(
	state: Square1State,
	path: Solution,
	tables: ReturnType<typeof buildPermutations>,
) {
	const {ids, swaps, subset, corners, edges, canonical, endgame} = tables;
	const firstCorner = (layer: number[]) => Number(layer[0] !== layer[1]);
	const top = firstCorner(state.top);
	const bottom = firstCorner(state.bottom);

	function permutation(edge: boolean) {
		const pieces = edge ? EDGES : CORNERS;
		const read = (layer: number[], start: number) =>
			[0, 3, 6, 9].map((i) => pieces.indexOf(layer[(i + start + (edge ? 11 : 0)) % 12]));
		return ids.get(read(state.top, top).concat(read(state.bottom, bottom)).join(''))!;
	}

	const moves: number[] = [];
	function search(cp: number, ep: number, remaining: number, last = 32): boolean {
		if (remaining === 0) return cp === ep && cp < 16;
		const flip = remaining & 1;
		const c = cp >> 4;
		const e = ep >> 4;
		if (
			corners[(c * SUBSETS + subset[e]) * 2 + flip] > remaining ||
			edges[(e * SUBSETS + subset[c]) * 2 + flip] > remaining
		) {
			return false;
		}
		if (remaining === 3 && !endgame.has(relativePosition(cp, ep))) return false;
		for (let move = 0; move < 32; move++) {
			if (last < 32 && !canonical[last * 32 + move]) continue;
			const corner = move & 15;
			const edge = edgeExchange(move);
			if (search(swaps[cp * 16 + corner], swaps[ep * 16 + edge], remaining - 1, move)) {
				moves.push(move);
				return true;
			}
		}
		return false;
	}

	let cp = permutation(false);
	const ep = permutation(true);
	let depth = Number(state.flipped);
	while (!search(cp, ep, depth)) depth += 2;
	let up = top;
	let down = bottom;
	for (const move of moves.reverse()) {
		const corner = move & 15;
		const upper = Number(move < 16) - 3 * (corner >> 2);
		const lower = Number(move < 16) - 3 * (corner & 3);
		path.push([upper - up, lower - down], '/');
		up = upper;
		down = lower;
		cp = swaps[cp * 16 + corner];
	}
	path.push([3 * (cp >> 2) - up, 3 * (cp & 3) + 1 - down]);
}

function scrambleFromSolution(path: Solution) {
	const result: string[] = [];
	function inverse(amount: number) {
		const turn = (12 - (amount % 12)) % 12;
		return turn > 6 ? turn - 12 : turn;
	}
	for (const move of path.reverse()) {
		if (move === '/') {
			result.push(move);
		} else {
			const a = inverse(move[0]);
			const b = inverse(move[1]);
			if (a || b) result.push(`(${a},${b})`);
		}
	}
	return result.join(' ');
}

let tooClose: ReturnType<typeof buildFilter> | undefined;
let graph: ReturnType<typeof buildShapes> | undefined;
let tables: ReturnType<typeof buildPermutations> | undefined;

export function generateSquare1(random: Random) {
	graph ??= buildShapes();
	tooClose ??= buildFilter(graph.routes);
	tables ??= buildPermutations();
	for (;;) {
		const state = randomState(random, graph.shapes);
		let route = graph.routes.get(shapeOf(state))!;
		if (tooClose(state, route.slices)) continue;
		const path: Solution = [];
		let square = state;
		while (route.next) {
			path.push([route.top, route.bottom], '/');
			square = turnAndSlice(square, route.top, route.bottom);
			route = route.next;
		}
		solveSquare(square, path, tables);
		return {scramble: scrambleFromSolution(path), state};
	}
}
