import {moves} from './cubies';

export const allTurns = moves.map((_, i) => i);
export const finishTurns = allTurns.filter((i) => Math.floor(i / 3) % 3 === 0 || i % 3 === 1);

export function orientationId(values: number[], base: number) {
	let id = 0;
	for (let i = 0; i < values.length - 1; i++) {
		id = id * base + values[i];
	}
	return id;
}

function orientationTable(permutations: number[][], deltas: number[][], base: number) {
	const count = permutations[0].length;
	const size = base ** (count - 1);
	const table = new Uint16Array(size * moves.length);
	const values = new Array<number>(count);
	for (let id = 0; id < size; id++) {
		let sum = 0;
		let rest = id;
		for (let i = count - 2; i >= 0; i--) {
			values[i] = rest % base;
			sum += values[i];
			rest = Math.floor(rest / base);
		}
		values[count - 1] = (base - (sum % base)) % base;
		for (let j = 0; j < moves.length; j++) {
			let next = 0;
			for (let i = 0; i < count - 1; i++) {
				next = next * base + ((values[permutations[j][i]] + deltas[j][i]) % base);
			}
			table[id * moves.length + j] = next;
		}
	}
	return table;
}

const counts = new Uint8Array(1 << 12);
for (let i = 1; i < counts.length; i++) {
	counts[i] = 1 + counts[i & (i - 1)];
}

function sliceTable() {
	const index = new Uint16Array(1 << 12);
	const masks: number[] = [];
	for (let mask = index.length - 1; mask >= 0; mask--) {
		if (counts[mask] === 4) {
			index[mask] = masks.length;
			masks.push(mask);
		}
	}
	const table = new Uint16Array(masks.length * moves.length);
	masks.forEach((mask, i) => {
		moves.forEach(({ep}, j) => {
			let moved = 0;
			for (let k = 0; k < ep.length; k++) {
				moved |= ((mask >> ep[k]) & 1) << k;
			}
			table[i * moves.length + j] = index[moved];
		});
	});
	return {
		table,
		id(edges: number[]) {
			return index[edges.reduce((mask, piece, i) => (piece < 8 ? mask : mask | (1 << i)), 0)];
		},
	};
}

export function permutationId(pieces: number[]) {
	let available = (1 << pieces.length) - 1;
	let id = 0;
	for (let i = 0; i < pieces.length - 1; i++) {
		const bit = 1 << pieces[i];
		id = id * (pieces.length - i) + counts[available & (bit - 1)];
		available ^= bit;
	}
	return id;
}

function permutationTable(turns: number[][]) {
	const count = turns[0].length;
	const size = count === 8 ? 40320 : 24;
	const table = new Uint16Array(size * turns.length);
	const pieces = new Array<number>(count);
	const result = new Array<number>(count);
	let offset = 0;
	function fill(position: number, used: number) {
		if (position === count) {
			for (const turn of turns) {
				for (let i = 0; i < count; i++) {
					result[i] = pieces[turn[i]];
				}
				table[offset++] = permutationId(result);
			}
			return;
		}
		for (let i = 0; i < count; i++) {
			if (used & (1 << i)) continue;
			pieces[position] = i;
			fill(position + 1, used | (1 << i));
		}
	}
	fill(0, 0);
	return table;
}

function distances(a: Uint16Array, b: Uint16Array, width: number) {
	const stride = b.length / width;
	const distance = new Uint8Array((a.length / width) * stride).fill(255);
	const queue = new Uint32Array(Math.ceil(distance.length / 4));
	distance[0] = 0;
	let start = 0;
	let end = 1;
	let depth = 0;
	while (end < queue.length && start < end) {
		const stop = end;
		for (; start < stop; start++) {
			const id = queue[start];
			const x = Math.floor(id / stride) * width;
			const y = (id % stride) * width;
			for (let turn = 0; turn < width; turn++) {
				const next = a[x + turn] * stride + b[y + turn];
				if (distance[next] !== 255) continue;
				distance[next] = depth + 1;
				if (end < queue.length) queue[end++] = next;
			}
		}
		depth++;
	}

	let changed = true;
	while (changed) {
		changed = false;
		for (let id = 0; id < distance.length; id++) {
			if (distance[id] !== 255) continue;
			const x = Math.floor(id / stride) * width;
			const y = (id % stride) * width;
			for (let turn = 0; turn < width; turn++) {
				if (distance[a[x + turn] * stride + b[y + turn]] === depth) {
					distance[id] = depth + 1;
					changed = true;
					break;
				}
			}
		}
		depth++;
	}
	return distance;
}

function buildNumericTables(slice: Uint16Array) {
	const twist = orientationTable(
		moves.map((m) => m.cp),
		moves.map((m) => m.co),
		3,
	);
	const flip = orientationTable(
		moves.map((m) => m.ep),
		moves.map((m) => m.eo),
		2,
	);
	const corners = permutationTable(finishTurns.map((i) => moves[i].cp));
	const edges = permutationTable(finishTurns.map((i) => moves[i].ep.slice(0, 8)));
	const middle = permutationTable(finishTurns.map((i) => moves[i].ep.slice(8).map((v) => v - 8)));
	return {
		twist,
		flip,
		corners,
		edges,
		middle,
		twistDepth: distances(twist, slice, moves.length),
		flipDepth: distances(flip, slice, moves.length),
		cornerDepth: distances(corners, middle, finishTurns.length),
		edgeDepth: distances(edges, middle, finishTurns.length),
	};
}

export type NumericTables = ReturnType<typeof buildNumericTables>;

export function buildTables(cached?: NumericTables) {
	const slice = sliceTable();
	return {slice, data: cached ?? buildNumericTables(slice.table), packed: false};
}
