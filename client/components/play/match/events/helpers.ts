import {IGameContext} from '@/components/play/game/Game';
import {updateMatchState} from '@/components/play/match/helpers/state';
import {IMatchContext} from '@/components/play/match/Match';

export function setExistingMatchData(gameContext: IGameContext, matchContext: IMatchContext) {
	const {
		matchLoaded,
		spectating,
		matchOver,
		setMatchOver,
		watchingPlayerId,
		setMatch,
		setMatchSession,
	} = matchContext;

	const match = gameContext.invite?.match;
	if (matchLoaded.current || !match) return;
	matchLoaded.current = true;

	if (spectating && !watchingPlayerId.current) {
		const players = match.participants || [];
		watchingPlayerId.current = players.length ? players[0].user_id : '';
	}
	const userId = watchingPlayerId.current || gameContext.playerId;

	const count = match.participants?.find((p) => p.user_id === userId)?.solves?.length ?? 0;
	matchContext.setTimerDisabled(
		!match.started_at ||
			!!match.ended_at ||
			!!match.participants?.some((p) => (p.solves?.length ?? 0) < count),
	);
	updateMatchState(
		match,
		matchOver,
		userId,
		gameContext,
		setMatch,
		setMatchSession,
		setMatchOver,
	);
}
