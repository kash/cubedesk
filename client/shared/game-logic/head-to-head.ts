import {MatchConst} from '@/client/shared/match/consts';
import {PlayerStatus} from '@/client/shared/match/types';
import {GameSolveRow, PlayerStatusInfo} from '@/components/play/game/Game';
import {ClientMatch, MatchParticipant} from '@/types/match';
import {MatchSolve} from '@/types/solve';
import {getTimeString} from '@/util/time';

interface RoundStatus {
	playerStatus: PlayerStatus;
	fastestSolve?: MatchSolve;
	fastestPlayer?: MatchParticipant;
}

export function getHeadToHeadTarget(match?: ClientMatch) {
	const session = match?.match_session;
	return (
		(!session?.rated && session?.game_options?.head_to_head_target_win_count) ||
		MatchConst.HEAD_TO_HEAD_FIRST_TO_COUNT
	);
}

export function getHeadToHeadPlayerStatusInfo(
	myId: string,
	_timeIndex: number,
	solves: MatchSolve[],
	match?: ClientMatch,
): PlayerStatusInfo {
	if (match?.ended_at && match.participants?.length === 1) {
		const player = match.participants[0];
		let status = PlayerStatus.None;
		if (!match.aborted && player.won) status = PlayerStatus.Won;
		if (!match.aborted && player.lost) status = PlayerStatus.Lost;
		return {status, statusPrompt: 'Opponent unavailable', statusBody: '—', points: 0};
	}

	const target = getHeadToHeadTarget(match);
	let points = 0;
	let status = PlayerStatus.Playing;
	if (match) {
		for (let i = 0; i < solves.length; i++) {
			const round = getStatusForSolveIndex(i, solves, match);
			if (round.playerStatus === PlayerStatus.Won) points++;
			if (round.playerStatus === PlayerStatus.Waiting) status = PlayerStatus.Waiting;
		}
	}

	return {
		status: points >= target ? PlayerStatus.Won : status,
		statusPrompt: `First to ${target} wins`,
		statusBody: String(points),
		points,
	};
}

export function getHeadToHeadSolveRowInfo(
	myId: string,
	timeIndex: number,
	solves: MatchSolve[],
	match?: ClientMatch,
): GameSolveRow {
	const mySolve = solves[timeIndex];

	const info: GameSolveRow = {
		id: `${timeIndex}`,
		index: timeIndex,
		indexText: `${timeIndex + 1}.`,
		solveStatus: PlayerStatus.Playing,
		solve: mySolve,
	};

	if (match?.ended_at && match.participants?.length === 1) {
		return {...info, solveStatus: PlayerStatus.None, solveDescription: 'Opponent unavailable'};
	}

	if (match?.participants?.length === 2) {
		const participants = match.participants;
		const other = participants[0].user_id === myId ? participants[1] : participants[0];
		const otherSolve = other.solves?.[timeIndex];

		if (otherSolve && (mySolve || !match.match_session?.rated)) {
			info.targetTime = otherSolve.time;
		}
	}

	// Match is required for Head to Head
	if (!match || !solves || !solves.length) {
		info.indexText = '';
		info.solveDescription = `Round ${timeIndex + 1}`;
		return info;
	}

	// Get standings for all (my) solves
	const currentRoundStatus = getStatusForSolveIndex(timeIndex, solves, match);
	if (currentRoundStatus.playerStatus === PlayerStatus.Tie) {
		info.solveDescription = 'Tie';
	} else if (currentRoundStatus.fastestPlayer && currentRoundStatus.fastestSolve) {
		const fastestTime = getTimeString(currentRoundStatus.fastestSolve.time, 2);

		if (currentRoundStatus.fastestPlayer.user_id === mySolve?.user_id) {
			info.solveDescription = 'You won!';
		} else if (currentRoundStatus.fastestPlayer.user) {
			info.solveDescription = `${currentRoundStatus.fastestPlayer.user.username} won`;
			if (match.participants && match.participants.length > 2) {
				info.solveDescription += ` (${fastestTime})`;
			}
		}
	} else if (
		currentRoundStatus.playerStatus === PlayerStatus.Waiting ||
		currentRoundStatus.playerStatus === PlayerStatus.Playing
	) {
		info.indexText = '';
		info.solveDescription = `Round ${timeIndex + 1}`;
	}

	info.solveStatus = currentRoundStatus.playerStatus;

	return info;
}

export function getStatusForSolveIndex(
	timeIndex: number,
	solves: MatchSolve[],
	match: ClientMatch,
): RoundStatus {
	const players = match.participants ?? [];
	if (!players.length || players.some((player) => !player.solves?.[timeIndex])) {
		return {playerStatus: solves[timeIndex] ? PlayerStatus.Waiting : PlayerStatus.Playing};
	}

	let fastestPlayer: MatchParticipant | undefined;
	let fastestSolve: MatchSolve | undefined;
	let tied = false;
	for (const player of players) {
		const solve = player.solves?.[timeIndex];
		if (!solve || solve.dnf) continue;
		if (!fastestSolve || solve.time < fastestSolve.time) {
			fastestPlayer = player;
			fastestSolve = solve;
			tied = false;
		} else if (solve.time === fastestSolve.time) {
			tied = true;
		}
	}

	if (!fastestPlayer || tied) return {playerStatus: PlayerStatus.Tie};

	return {
		playerStatus:
			fastestPlayer.user_id === solves[timeIndex]?.user_id
				? PlayerStatus.Won
				: PlayerStatus.Lost,
		fastestPlayer,
		fastestSolve,
	};
}
