import {PlayerStatus} from '@/client/shared/match/types';
import {IGameContext} from '@/components/play/game/Game';
import {ClientMatch} from '@/types/match';
import {Solve} from '@/types/solve';
import {snakifyObject} from '@/util/strings/snakify';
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

	async function getSessionId(): Promise<string> {
		if (sessionId) {
			return sessionId;
		}

		const gameSession = await trpc.game.createSession.mutate({
			gameType,
			matchId: match?.id || null,
		});

		if (!gameSession?.id) {
			throw new Error('Failed to create game session');
		}

		setSessionId(gameSession.id);
		return gameSession.id;
	}

	async function addTimeToHistory(solve: Solve) {
		let gameSessionId = sessionId;
		if (!gameSessionId) {
			gameSessionId = await getSessionId();
		}

		const newSolve = await trpc.solve.create.mutate({
			...snakifyObject(solve),
			game_session_id: gameSessionId,
		});

		if (!newSolve) {
			throw new Error('Failed to create solve');
		}

		return newSolve as unknown as Solve;
	}

	function nextChallenge() {
		setTimeIndex(timeIndex + 1);
		updateScramble();
	}

	const newSolve = await addTimeToHistory(solve);
	if (match) return;

	const solveInfo = getSolveRowInfo(solve.user_id, timeIndex, [...solves, solve]);
	if (solveInfo.solveStatus !== PlayerStatus.Lost) {
		nextChallenge();
	}

	setSolves([...solves, newSolve]);
}
