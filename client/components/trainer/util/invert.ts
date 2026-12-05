const MOVE = /^\d*[URFDLBurfdlbxyzMES]w?\d*'?$/;

export function invertAlgorithm(algorithm: string): string | null {
	const moves = algorithm
		.replace(/[()[\]]/g, ' ')
		.split(/\s+/)
		.filter(Boolean);
	if (!moves.length || !moves.every((move) => MOVE.test(move))) return null;

	return moves
		.reverse()
		.map((move) => {
			if (move.endsWith("'")) return move.slice(0, -1);
			if (/[A-Za-z]2$/.test(move)) return move;
			return `${move}'`;
		})
		.join(' ');
}
