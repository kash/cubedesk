import {MatchConst} from '@/client/shared/match/consts';
import {PlayerStatus} from '@/client/shared/match/types';
import {GameSolveRow, PlayerStatusInfo} from '@/components/play/game/Game';
import {MatchSolve} from '@/types/solve';
import {getTimeString} from '@/util/time';

export function getEliminationPlayerStatus(
	myId: string,
	timeIndex: number,
	solves: MatchSolve[],
): PlayerStatusInfo {
	const {targetTime} = getTargetTime(timeIndex);
	const lost = solves.some(
		(_, index) =>
			getEliminationSolveRowInfo(myId, index, solves).solveStatus === PlayerStatus.Lost,
	);

	return {
		status: lost ? PlayerStatus.Lost : PlayerStatus.Playing,
		points: solves.length,
		statusBody: getTimeString(targetTime),
		statusPrompt: 'Time to beat',
	};
}

export function getEliminationSolveRowInfo(
	myId: string,
	timeIndex: number,
	solves: MatchSolve[],
): GameSolveRow {
	const lastSolve = solves[timeIndex];
	const {percent, targetTime} = getTargetTime(timeIndex);

	const dnf = lastSolve?.dnf;
	const solveTime = lastSolve?.time;
	const solveFailed = solveTime !== undefined && (dnf || solveTime > targetTime);
	const solvePassed = solveTime !== undefined && !dnf && solveTime <= targetTime;

	let solveStatus = PlayerStatus.Playing;
	if (solveFailed) {
		solveStatus = PlayerStatus.Lost;
	} else if (solvePassed) {
		solveStatus = PlayerStatus.Won;
	}

	return {
		id: `${timeIndex}`,
		index: timeIndex,
		indexText: `${timeIndex + 1}.`,
		solveTime,
		targetTime,
		solveStatus,
		solve: lastSolve,
		solveDescription: `${percent.toFixed(1)}%`,
	};
}

function getTargetTime(timeIndex: number) {
	let percent = 100;
	let targetTime = MatchConst.ELIMINATION_START_TIME_SECONDS;
	for (let i = 0; i < timeIndex; i += 1) {
		percent *= 1 - MatchConst.ELIMINATION_CHANGE_RATE_PERCENT / 100;
		targetTime = targetTime * (1 - MatchConst.ELIMINATION_CHANGE_RATE_PERCENT / 100);
	}

	return {
		targetTime,
		percent,
	};
}
