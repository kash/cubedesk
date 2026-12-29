import {IGameContext} from '@/components/play/game/Game';
import {getExistingMatch} from '@/components/play/helpers/match';
import {updateMatchState} from '@/components/play/match/helpers/state';
import {IMatchContext} from '@/components/play/match/Match';
import {UserAccount} from '@/types/user';

export async function setExistingMatchData(
	me: UserAccount,
	gameContext: IGameContext,
	matchContext: IMatchContext,
) {
	const {
		matchLoaded,
		spectating,
		matchOver,
		setMatchOver,
		watchingPlayerId,
		setMatch,
		setMatchSession,
	} = matchContext;

	const matchLinkCode = gameContext.linkCode;
	if (matchLoaded.current) {
		return;
	}

	const match = await getExistingMatch(null, matchLinkCode);
	if (!match) {
		throw new Error('Invalid link code');
	}

	if (spectating && !watchingPlayerId.current) {
		const players = match.participants || [];
		watchingPlayerId.current = players.length ? players[0].user_id : '';
	}
	const userId = watchingPlayerId.current || me.id;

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
