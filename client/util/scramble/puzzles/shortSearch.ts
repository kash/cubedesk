import {Random, randomPermutation} from '@/util/scramble/random';

export function rotate(sticker: string, ...cycles: string[]): string {
	let result = '';
	for (const letter of sticker) {
		const cycle = cycles.find((axis) => axis.includes(letter));
		result += cycle ? cycle[(cycle.indexOf(letter) + 1) % cycle.length] : letter;
	}
	return result;
}

export function stickerTurns(stickers: string[], turns: ((piece: string) => string)[]) {
	return turns.map((turn) => {
		const moved = stickers.map(turn);
		return stickers.map((sticker) => moved.indexOf(sticker));
	});
}

function applyTurn(state: string, turn: number[]) {
	let next = '';
	for (const source of turn) {
		next += state[source];
	}
	return next;
}

export function buildOrbit(solved: string, turns: number[][], order: 3 | 4 = 3) {
	const positions = [solved];
	const index = new Map([[solved, 0]]);
	const distance = [0];
	const moves: number[][] = [];

	for (let i = 0; i < positions.length; i++) {
		const row: number[] = [];
		for (const turn of turns) {
			let next = positions[i];
			for (let power = 1; power < order; power++) {
				next = applyTurn(next, turn);
				let id = index.get(next);
				if (id === undefined) {
					id = positions.length;
					index.set(next, id);
					positions.push(next);
					distance.push(distance[i] + 1);
				}
				row.push(id);
			}
		}
		moves.push(row);
	}
	return {positions, distance, moves, order};
}

type Orbit = ReturnType<typeof buildOrbit>;

const LENGTH = 11;

export function shortScramble(
	random: Random,
	faces: string,
	first: Orbit,
	second: Orbit,
	minimum: number,
	effort?: (face: string, previous: string) => number,
) {
	const inverse = first.order === 3 ? ["'", ''] : ["'", '2', ''];
	const order = randomPermutation(random, first.moves[0].length);
	const choices = [...faces, ''].map((previous) => {
		const options = order.map((move) => {
			const axis = Math.floor(move / inverse.length);
			const face = faces[axis];
			const token = face + inverse[move % inverse.length];
			const cost = effort?.(face, previous) ?? 0;
			return {move, axis, token, cost};
		});
		return options.filter(({axis}) => faces[axis] !== previous);
	});
	const path: string[] = [];

	function search(
		a: number,
		b: number,
		left: number,
		budget: number,
		previous = faces.length,
	): boolean {
		if (first.distance[a] > left || second.distance[b] > left) {
			return false;
		}
		if (!left) {
			return true;
		}
		for (const {move, axis, token, cost} of choices[previous]) {
			if (
				cost <= budget &&
				search(first.moves[a][move], second.moves[b][move], left - 1, budget - cost, axis)
			) {
				path[left - 1] = token;
				return true;
			}
		}
		return false;
	}

	function tooClose(a: number, b: number) {
		const bound = Math.max(first.distance[a], second.distance[b]);
		for (let depth = bound; depth < minimum; depth++) {
			if (search(a, b, depth, Infinity)) {
				return true;
			}
		}
		return false;
	}

	let a: number;
	let b: number;
	do {
		a = random.int(first.positions.length);
		b = random.int(second.positions.length);
	} while (tooClose(a, b));

	const maxCost = Math.max(...choices.flat().map(({cost}) => cost));
	for (let budget = 0; budget <= LENGTH * maxCost; budget++) {
		if (search(a, b, LENGTH, budget)) {
			return {
				scramble: path.join(' '),
				first: first.positions[a],
				second: second.positions[b],
			};
		}
	}
	throw new Error(`No ${LENGTH}-turn scramble found for ${faces}`);
}
