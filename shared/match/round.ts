interface RoundPlayer {
	solves?: {time: number; dnf: boolean}[];
}

export function getRoundWinner<T extends RoundPlayer>(players: T[], index: number): T | undefined {
	let winner: T | undefined;
	let fastestTime = Infinity;
	let tied = false;

	for (const player of players) {
		const solve = player.solves?.[index];
		if (!solve) return;
		if (solve.dnf) continue;
		if (solve.time < fastestTime) {
			winner = player;
			fastestTime = solve.time;
			tied = false;
		} else if (solve.time === fastestTime) {
			tied = true;
		}
	}

	return tied ? undefined : winner;
}

export function classifyMargin(a: number, b: number) {
	const gap = Math.abs(a - b);
	return {
		close: Math.round(gap * 1000) <= 250,
		decisive: gap >= Math.max(1, Math.min(a, b) * 0.2),
	};
}
