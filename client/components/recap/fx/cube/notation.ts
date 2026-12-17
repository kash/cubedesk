export interface CubeMove {
	axis: 0 | 1 | 2;
	layer: -1 | 0 | 1;
	turns: number;
}

const FACES: Record<string, [0 | 1 | 2, -1 | 0 | 1, number]> = {
	R: [0, 1, -1],
	L: [0, -1, 1],
	M: [0, 0, 1],
	U: [1, 1, -1],
	D: [1, -1, 1],
	E: [1, 0, 1],
	F: [2, 1, -1],
	B: [2, -1, 1],
	S: [2, 0, -1],
};

export function parseMoves(notation: string): CubeMove[] {
	const moves: CubeMove[] = [];
	for (const token of notation.trim().split(/\s+/)) {
		if (!token) {
			continue;
		}
		const face = FACES[token[0].toUpperCase()];
		if (!face) {
			continue;
		}
		const suffix = token.slice(1);
		let turns = face[2];
		if (suffix.includes('2')) {
			turns *= 2;
		}
		if (suffix.includes("'")) {
			turns = -turns;
		}
		moves.push({axis: face[0], layer: face[1], turns});
	}
	return moves;
}

export function invertMove(move: CubeMove): CubeMove {
	return {axis: move.axis, layer: move.layer, turns: -move.turns};
}

export function invertMoves(moves: CubeMove[]): CubeMove[] {
	return moves.map(invertMove).reverse();
}

export function moveWeight(move: CubeMove): number {
	return Math.abs(move.turns) === 2 ? 1.5 : 1;
}
