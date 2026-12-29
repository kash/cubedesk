export const MAX_SOLVE_TIME_MS = 120_000;
const MAX_INACTIVITY_MS = 90_000;
export const RECONNECT_MS = 30_000;

interface Activity {
	solve_started_at?: Date | null;
	disconnected_at?: Date | null;
	solves: {created_at?: Date}[];
	lost: boolean;
}

export function isCurrentRound(player: Activity, players: Activity[], round: number) {
	return player.solves.length === round && players.every((p) => p.solves.length >= round);
}

export function getDeadline(player: Activity, players: Activity[]) {
	if (player.lost) return null;
	if (player.disconnected_at) {
		return {reason: 'DISCONNECT', at: player.disconnected_at.getTime() + RECONNECT_MS} as const;
	}
	if (player.solve_started_at) {
		return {
			reason: 'SOLVE_TIMEOUT',
			at: player.solve_started_at.getTime() + MAX_SOLVE_TIME_MS,
		} as const;
	}
	const ahead = players.filter((p) => p.solves.length > player.solves.length);
	if (!ahead.length) return null;
	const waitingSince = Math.min(
		...ahead.map((p) => p.solves[player.solves.length].created_at?.getTime() ?? Infinity),
	);
	return {reason: 'INACTIVITY', at: waitingSince + MAX_INACTIVITY_MS} as const;
}
