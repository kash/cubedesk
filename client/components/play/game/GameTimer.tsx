import {PlayerStatus} from '@/client/shared/match/types';
import EliminationGame from '@/components/play/elimination/EliminationGame';
import {GameContext} from '@/components/play/game/Game';
import GameExitButton from '@/components/play/game/GameExitButton';
import {PLAY_PATH} from '@/components/play/helpers/links';
import onSolve from '@/components/play/helpers/on-solve';
import Match, {MatchContext} from '@/components/play/match/Match';
import {TimerProps} from '@/components/timer/@types/interfaces';
import {isMatchType} from '@/shared/match/consts';
import {ClientMatch} from '@/types/match';
import {MatchSolve, Solve} from '@/types/solve';
import {useMe} from '@/util/hooks/useMe';
import React, {useContext} from 'react';

export default function GameTimer() {
	const context = useContext(GameContext);
	const matchContext = useContext(MatchContext);
	const me = useMe();

	const {
		eventType,
		gameType,
		visual1,
		visual2,
		visual3,
		showTimer,
		solves,
		timeIndex,
		getPlayerStatusInfo,
		linkCode,
		closeTimer,
		setSolves,
		matchOpen,
	} = context;

	const scramble = context.scramble || ' ';

	if (!matchOpen && !showTimer) {
		return null;
	}

	function updateSolves(solves: MatchSolve[]) {
		setSolves(solves);
	}

	const playerStatus = getPlayerStatusInfo(
		me.id,
		timeIndex,
		solves,
		matchContext?.match ?? undefined,
	);

	async function timerOnSolve(solve: Solve, match?: ClientMatch) {
		return onSolve(solve, context, match);
	}

	const disabled = playerStatus.status === PlayerStatus.Lost;

	const timerParams: TimerProps = {
		scramble: disabled ? ' ' : scramble,
		scrambleLocked: true,
		inDialog: true,
		disabled,
		ignorePbEvents: true,
		solvesFilter: {
			game_session_id: context.sessionId || undefined,
		},
		onSolve: timerOnSolve,
		eventType,
		headerOptions: {
			hideSessionSelector: true,
			hideNewSession: true,
			hideEventType: true,
			exitButton: <GameExitButton />,
		},
	};

	if (matchOpen && isMatchType(gameType)) {
		timerParams.timerCustomFooterModules = [visual1, visual2, visual3?.(context)].map(
			(module) => ({customBody: () => ({module}), hideAllOptions: true}),
		);
		return (
			<Match
				timerParams={timerParams}
				onSolve={timerOnSolve}
				matchPath={PLAY_PATH}
				onClose={closeTimer}
				solveIndex={timeIndex}
				updateSolves={updateSolves}
				linkCode={linkCode || ''}
				matchType={gameType}
				eventType={eventType}
				minPlayers={2}
				maxPlayers={2}
			/>
		);
	}

	return showTimer ? (
		<EliminationGame timerParams={timerParams} cleared={playerStatus.points} />
	) : null;
}
