import {reactState} from '@/@types/react';
import {IGameContext} from '@/components/play/game/Game';
import {ClientMatch} from '@/types/match';
import {MatchSession} from '@/types/match';
import {MatchSolve} from '@/types/solve';

interface ExistingMatch {
	match: ClientMatch;
	solves: MatchSolve[];
	timeIndex: number;
	opponentSolves: Record<string, MatchSolve[]>;
}

export function updateMatchState(
	match: ClientMatch,
	matchOver: boolean,
	userId: string,
	gameContext: IGameContext,
	setMatch: reactState<ClientMatch | null>,
	setMatchSession: reactState<MatchSession | null>,
	setMatchOver: reactState<boolean>,
	skipSettingSession?: boolean
) {
	const {setSolves, setTimeIndex} = gameContext;
	const matchState = getMatchState(match, userId);

	setMatch(match);
	setSolves(matchState.solves);
	setTimeIndex(matchState.timeIndex);

	if (!skipSettingSession && match.match_session) {
		setMatchSession(match.match_session);
	}

	if (match?.ended_at && !matchOver) {
		setMatchOver(true);
	}
}

function getMatchState(match: ClientMatch, userId: string): ExistingMatch {
	let solves: MatchSolve[] = [];

	const opponentSolves: Record<string, MatchSolve[]> = {};

	const players = match.participants || [];
	const firstUserId = players.length ? players[0].user_id : null;
	const pickedUserId = userId || firstUserId;

	for (const part of players) {
		if (part.user_id === pickedUserId) {
			solves = [...(part.solves || [])];
		} else {
			opponentSolves[part.user_id] = part.solves ?? [];
		}
	}

	let timeIndex = solves.length;
	if (solves.length && match.ended_at) {
		timeIndex -= 1;
	}

	return {
		match,
		solves,
		opponentSolves,
		timeIndex,
	};
}
