import {phase3} from './centers';
import {faces, moves, pairs, parity, range} from './cube';

const MAX_DEPTH = 9;
const EVEN_SUFFIXES = 20160;

export function pairedOrbits(wings: number[]) {
	let occupied = 0;
	let flipped = 0;
	for (let i = 0; i < 12; i++) {
		const piece = wings[i];
		const bit = 1 << (piece % 12);
		if (occupied & bit) {
			return null;
		}
		occupied |= bit;
		flipped ^= Number(piece >= 12);
	}
	if (flipped) {
		return null;
	}
	const other = new Uint8Array(12);
	const permutation = wings.slice(0, 12).map((wing) => wing % 12);
	for (let i = 0; i < 12; i++) {
		other[wings[12 + i] % 12] = i;
	}
	return {
		links: Uint8Array.from(permutation, (piece) => other[piece]),
		parity: parity(permutation),
	};
}

const destinations = moves.map(({wings}) =>
	Uint8Array.from(range(12), (i) => wings.indexOf(i + 12) - 12),
);

export function turnLinks(links: Uint8Array, id: number, next: Uint8Array) {
	const from = moves[id].wings;
	const to = destinations[id];
	for (let i = 0; i < 12; i++) {
		next[i] = to[links[from[i]]];
	}
}

function symmetry(id: number) {
	const up = id & 1;
	const front = (id >> 1) & 1;
	const changeAxis = id >> 2;
	const flip = [up, up ^ front, front];
	const image = range(6).map((i) => {
		const axis = i % 3;
		const offset = Number(i >= 3) ^ flip[axis];
		return faces[(changeAxis ? 2 - axis : axis) + offset * 3];
	});
	const to = pairs.map(([a, b]) =>
		pairs.findIndex(
			(pair) =>
				pair.includes(image[faces.indexOf(a)]) && pair.includes(image[faces.indexOf(b)]),
		),
	);
	const from = range(12).map((i) => to.indexOf(i));
	return {from, to};
}

function prefix(links: Uint8Array) {
	return (links[0] << 12) | (links[1] << 8) | (links[2] << 4) | links[3];
}

function makeKey() {
	const symmetries = range(8).map(symmetry);
	let groups = 0;
	const prefixIndex = new Uint16Array(1 << 16);
	const unused = new Uint16Array(1 << 16);
	const choices = new Uint8Array(1 << 16);
	const counts = new Uint8Array(1 << 12);
	for (let i = 1; i < counts.length; i++) {
		counts[i] = 1 + counts[i & (i - 1)];
	}
	const head = new Uint8Array(4);
	const rotated = new Uint8Array(4);
	for (let i = 0; i < choices.length; i++) {
		let bits = 0;
		for (let j = 0; j < 4; j++) {
			head[j] = (i >> (12 - j * 4)) & 15;
			bits |= 1 << head[j];
		}
		if (bits >= counts.length || counts[bits] !== 4) {
			continue;
		}
		let min = Infinity;
		for (let s = 0; s < 8; s++) {
			const {from, to} = symmetries[s];
			for (let j = 0; j < 4; j++) {
				rotated[j] = to[head[from[j]]];
			}
			const key = prefix(rotated);
			if (key <= min) {
				choices[i] = (key === min ? choices[i] : 0) | (1 << s);
				min = key;
				unused[i] =
					4095 ^
					((1 << rotated[0]) | (1 << rotated[1]) | (1 << rotated[2]) | (1 << rotated[3]));
			}
		}
		prefixIndex[i] = min === i ? groups++ : prefixIndex[min];
	}

	function key(links: Uint8Array) {
		const head = prefix(links);
		let best = Infinity;
		for (let options = choices[head]; options; options &= options - 1) {
			const {from, to} = symmetries[31 - Math.clz32(options & -options)];
			let value = 0;
			let remaining = unused[head];
			for (let i = 4; i < 10; i++) {
				const bit = 1 << to[links[from[i]]];
				value = value * (12 - i) + counts[remaining & (bit - 1)];
				remaining ^= bit;
			}
			if (value < best) {
				best = value;
			}
		}
		return prefixIndex[head] * EVEN_SUFFIXES + best;
	}
	return {key, size: groups * EVEN_SUFFIXES};
}

export function edgeDistances() {
	const {key, size} = makeKey();
	const table = new Uint8Array(size / 2);
	function lookup(value: number) {
		return (table[value >> 1] >> (4 * (value & 1))) & 15;
	}
	function set(value: number, depth: number) {
		table[value >> 1] |= (depth + 1) << (4 * (value & 1));
	}

	let queue = new Uint8Array(12 * 1024);
	queue.set(range(12));
	set(key(queue), 0);
	let start = 0;
	let end = 12;
	const next = new Uint8Array(12);
	for (let depth = 1; depth <= MAX_DEPTH; depth++) {
		const stop = end;
		while (start < stop) {
			const links = queue.subarray(start, start + 12);
			start += 12;
			for (const move of phase3) {
				turnLinks(links, move.id, next);
				const value = key(next);
				if (lookup(value)) {
					continue;
				}
				set(value, depth);
				if (depth < MAX_DEPTH) {
					if (end === queue.length) {
						const larger = new Uint8Array(end * 2);
						larger.set(queue);
						queue = larger;
					}
					queue.set(next, end);
					end += 12;
				}
			}
		}
	}

	return function steps(links: Uint8Array) {
		const entry = lookup(key(links));
		return entry ? entry - 1 : MAX_DEPTH + 1;
	};
}
