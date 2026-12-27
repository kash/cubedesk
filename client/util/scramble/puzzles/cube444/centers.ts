import {Move, moves, parity, range} from './cube';

export const phase2 = moves.filter(({wide, turns, axis}) => !wide || turns === 2 || axis === 1);
export const phase3 = phase2.filter(({turns, axis}) => turns === 2 || axis !== 1);

function popcount(value: number) {
	let bits = 0;
	for (; value; value &= value - 1) {
		bits++;
	}
	return bits;
}

function choose(n: number, k: number) {
	let combinations = 1;
	for (let i = 0; i < k; i++) {
		combinations = (combinations * (n - i)) / (i + 1);
	}
	return combinations;
}

function rank(mask: number, high: boolean) {
	let bits = high ? 8 : popcount(mask);
	let rank = 0;
	while (mask) {
		const bit = 31 - Math.clz32(mask);
		rank += choose(bit + (high ? 12 : 0), bits);
		bits--;
		mask ^= 1 << bit;
	}
	return rank;
}

function permutations(offset: number) {
	const table = new Int32Array(4096 * moves.length);
	for (const move of moves) {
		const destinations = range(12).map((i) => 1 << move.centers.indexOf(offset + i));
		const start = move.id * 4096;
		for (let mask = 1; mask < 4096; mask++) {
			const bit = 31 - Math.clz32(mask);
			table[start + mask] = destinations[bit] | table[start + (mask ^ (1 << bit))];
		}
	}
	return table;
}

export function oppositeCenters() {
	const lower = permutations(0);
	const upper = permutations(12);
	const lowRank = Int32Array.from(range(4096), (i) => rank(i, false));
	const highRank = Int32Array.from(range(4096), (i) => rank(i, true));
	const queue = new Int32Array(choose(24, 8));
	const distance = new Uint8Array(queue.length).fill(255);

	function index(mask: number) {
		return lowRank[mask & 4095] + highRank[mask >>> 12];
	}
	function turn(mask: number, id: number) {
		return lower[id * 4096 + (mask & 4095)] | upper[id * 4096 + (mask >>> 12)];
	}

	queue[0] = 0xff0000;
	distance[index(queue[0])] = 0;
	let size = 1;
	for (let i = 0; i < size && size < queue.length; i++) {
		const mask = queue[i];
		const next = distance[index(mask)] + 1;
		for (let j = 0; j < moves.length; j++) {
			const moved = turn(mask, j);
			const key = index(moved);
			if (distance[key] === 255) {
				distance[key] = next;
				queue[size++] = moved;
			}
		}
	}
	return {turn, steps: (mask: number) => distance[index(mask)]};
}

function group(offset: number, count: number, allowed: Move[], mergeOpposites: boolean) {
	const full = (1 << count) - 1;
	const positions = range((full + 1) >> Number(mergeOpposites)).filter(
		(mask) => popcount(mask) === count / 2,
	);
	const index = new Uint16Array(full + 1);
	positions.forEach((mask, i) => {
		index[mask] = i;
		if (mergeOpposites) {
			index[mask ^ full] = i;
		}
	});
	const transitions = new Uint16Array(positions.length * moves.length);
	for (const move of allowed) {
		const sources = move.centers.slice(offset, offset + count);
		positions.forEach((mask, i) => {
			let next = 0;
			for (let bit = 0; bit < count; bit++) {
				next |= ((mask >> (sources[bit] - offset)) & 1) << bit;
			}
			transitions[i * moves.length + move.id] = index[next];
		});
	}
	return {size: positions.length, index, transitions};
}

function distances(
	size: number,
	goals: number[],
	allowed: Move[],
	turn: (state: number, move: number) => number,
) {
	const steps = new Uint8Array(size).fill(255);
	const queue = new Uint32Array(size);
	queue.set(goals);
	for (const goal of goals) {
		steps[goal] = 0;
	}
	let length = goals.length;
	for (let i = 0; i < length; i++) {
		const state = queue[i];
		for (const move of allowed) {
			const next = turn(state, move.id);
			if (steps[next] === 255) {
				steps[next] = steps[state] + 1;
				queue[length++] = next;
			}
		}
	}
	return steps;
}

function maskOf(centers: number[], test: (color: number) => boolean) {
	return centers.reduce((mask, color, i) => mask | (Number(test(color)) << i), 0);
}

export function axisMask(centers: number[], axis: number) {
	return maskOf(centers, (color) => color % 3 === axis);
}

export function splitCenters() {
	const sides = group(16, 8, phase2, true);
	const middle = group(0, 16, phase2, true);
	const width = sides.size * 2;
	const sideGoals = distances(
		sides.size,
		[sides.index[15]],
		phase3,
		(state, move) => sides.transitions[state * moves.length + move],
	);
	const goals = range(sides.size)
		.filter((i) => sideGoals[i] < 255)
		.map((i) => i * 2);

	function state(centers: number[], wingParity: number) {
		const sideMask = maskOf(centers, (color) => color < 3) >>> 16;
		const otherMask = axisMask(centers, centers[0] % 3);
		return middle.index[otherMask] * width + 2 * sides.index[sideMask] + wingParity;
	}
	function turn(state: number, id: number) {
		const a = middle.transitions[Math.floor(state / width) * moves.length + id];
		const b = sides.transitions[((state % width) >> 1) * moves.length + id];
		const parity = (state & 1) ^ moves[id].wingParity;
		return a * width + b * 2 + parity;
	}
	const steps = distances(width * middle.size, goals, phase2, turn);
	return {state, turn, steps};
}

export function finishCenters() {
	const up = group(0, 8, phase3, false);
	const front = group(8, 8, phase3, false);
	const right = group(16, 8, phase3, false);
	const width = up.size;

	function combine(a: number, b: number, c: number, mismatch: number) {
		return ((up.index[a] * width + front.index[b]) * width + right.index[c]) * 2 + mismatch;
	}
	function state(centers: number[], mismatch: number) {
		const swapped = parity([centers[0] % 3, centers[16] % 3, centers[8] % 3]);
		const mask = maskOf(centers, (color) => color < 3);
		return combine(
			mask & 255,
			(mask >>> 8) & 255,
			(mask >>> 16) ^ (swapped * 255),
			mismatch ^ swapped,
		);
	}
	function turn(state: number, id: number) {
		const groups = state >> 1;
		const a = up.transitions[Math.floor(groups / (width * width)) * moves.length + id];
		const b = front.transitions[(Math.floor(groups / width) % width) * moves.length + id];
		const c = right.transitions[(groups % width) * moves.length + id];
		return ((a * width + b) * width + c) * 2 + ((state & 1) ^ Number(moves[id].wide));
	}
	const goals = [
		combine(15, 15, 15, 0),
		combine(15, 240, 240, 0),
		combine(240, 15, 240, 0),
		combine(240, 240, 15, 0),
	];
	const steps = distances(width ** 3 * 2, goals, phase3, turn);
	return {state, turn, steps};
}
