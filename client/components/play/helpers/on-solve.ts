import {PlayerStatus} from '@/client/shared/match/types';
import {IGameContext} from '@/components/play/game/Game';
import {isMatchGuest} from '@/shared/match/consts';
import {ClientMatch} from '@/types/match';
import {Solve} from '@/types/solve';
import {trpc} from '@/util/trpc';

export default async function onSolve(solve: Solve, context: IGameContext, match?: ClientMatch) {
	const {
		sessionId,
		gameType,
		setSessionId,
		solves,
		setSolves,
		timeIndex,
		getSolveRowInfo,
		setTimeIndex,
		updateScramble,
	} = context;

	if (match && isMatchGuest(context.playerId)) {
		const {time, raw_time, dnf, plus_two, scramble} = solve;
		await trpc.match.guestSolve.mutate({
			matchId: match.id,
			sessionId: match.match_session_id,
			change: {
				kind: 'create',
				round: timeIndex,
				solve: {time, raw_time: raw_time ?? time, dnf, plus_two, scramble},
			},
		});
		return;
	}

	let gameSessionId = sessionId;
	if (!match && !gameSessionId) {
		const gameSession = await trpc.game.createSession.mutate({gameType});
		gameSessionId = gameSession.id;
		setSessionId(gameSessionId);
	}

	const newSolve = await trpc.solve.create.mutate({
		...solve,
		game_session_id: gameSessionId,
		round: match ? timeIndex : undefined,
	});
	if (match) return;

	const solveInfo = getSolveRowInfo(solve.user_id, timeIndex, [...solves, solve]);
	if (solveInfo.solveStatus !== PlayerStatus.Lost) {
		setTimeIndex(timeIndex + 1);
		updateScramble();
	}

	setSolves([...solves, {...solve, id: newSolve.id}]);
}
