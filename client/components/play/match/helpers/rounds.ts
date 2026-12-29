import {getHeadToHeadTarget, getStatusForSolveIndex} from '@/client/shared/game-logic/head-to-head';
import {classifyMargin} from '@/shared/match/round';
import {ClientMatch, MatchSession} from '@/types/match';
import {MatchSolve} from '@/types/solve';

export function formatMatchTime(seconds: number) {
	const ms = Math.round(seconds * 1000);
	const minutes = Math.floor(ms / 60000);
	const remainder = ((ms % 60000) / 1000).toFixed(3).replace(/0$/, '');
	if (!minutes) return remainder;
	return `${minutes}:${ms % 60000 < 10000 ? '0' : ''}${remainder}`;
}

function validSolve(solve?: MatchSolve): solve is MatchSolve {
	return !!solve && !solve.dnf && solve.time >= 0;
}

export function getDuel(match: ClientMatch, viewerId: string, session?: MatchSession | null) {
	if (match.participants?.length !== 2) return null;

	const participants = [...match.participants];
	if (participants[1].user_id === viewerId) participants.reverse();
	const [left, right] = participants.map((player) => player.solves ?? []);
	const completed = Math.min(left.length, right.length);
	const target = getHeadToHeadTarget(match);
	const rounds = Array.from({length: Math.max(left.length, right.length)}, (_, index) => {
		const complete = index < completed;
		const solves = participants.map((player) =>
			complete || match.ended_at || !match.match_session?.rated || player.user_id === viewerId
				? player.solves?.[index]
				: undefined,
		);
		const winner = complete
			? getStatusForSolveIndex(index, left, match).fastestPlayer
			: undefined;
		const margin =
			winner && validSolve(left[index]) && validSolve(right[index])
				? Math.abs(left[index].time - right[index].time)
				: null;
		const {close, decisive} =
			margin === null
				? {close: false, decisive: false}
				: classifyMargin(left[index].time, right[index].time);
		return {number: index + 1, solves, complete, winner, margin, close, decisive};
	});

	const players = participants.map((player) => {
		const times = (player.solves ?? [])
			.slice(0, completed)
			.filter(validSolve)
			.map((s) => s.time);
		const points = rounds.filter((round) => round.winner?.user_id === player.user_id).length;
		const previousWins =
			session?.matches?.filter(
				(game) =>
					game.winner_id === player.user_id &&
					game.ended_at &&
					new Date(game.ended_at) < new Date(match.created_at),
			).length ?? 0;
		return {
			player,
			isYou: player.user_id === viewerId,
			name: player.user_id === viewerId ? 'You' : (player.user?.username ?? 'Opponent'),
			points,
			matchPoint: !match.ended_at && points === target - 1,
			series: previousWins + Number(!!match.ended_at && !match.aborted && player.won),
			best: times.length ? Math.min(...times) : null,
			average: times.length
				? times.reduce((sum, time) => sum + time, 0) / times.length
				: null,
			elo: match.elo_log?.find((log) => log.player_id === player.user_id),
			done: player.has_pending_solve || (player.solves?.length ?? 0) > completed,
		};
	});
	const fastest = Math.min(...players.map((p) => p.best ?? Infinity));
	return {players, rounds, target, completed, fastest, last: rounds[completed - 1]};
}

export type Duel = NonNullable<ReturnType<typeof getDuel>>;
export type DuelRound = Duel['rounds'][number];
