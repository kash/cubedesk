import {PlayerStatus} from '@/client/shared/match/types';
import {GameContext} from '@/components/play/game/Game';
import {MatchContext} from '@/components/play/match/Match';
import Challengers from '@/components/play/target/challengers/Challengers';
import {Button} from '@/components/ui/button';
import React, {useContext} from 'react';

// Center module that shows game/match status
export default function MatchModule() {
	const gameContext = useContext(GameContext);
	const matchContext = useContext(MatchContext);
	const {playerId} = gameContext;

	const {matchOpen, retrySolve, solves, getPlayerStatusInfo, timeIndex} = gameContext;
	const playerStatus = getPlayerStatusInfo(
		playerId,
		timeIndex,
		solves,
		matchContext?.match ?? undefined,
	);
	const retryAlert =
		playerStatus.status === PlayerStatus.Lost && !matchOpen ? (
			<Button variant="secondary" onClick={retrySolve}>
				Retry failed solve
			</Button>
		) : null;

	return (
		<div className="relative box-border grid h-full grid-rows-[40px_1fr] items-center">
			<div className="flex h-full w-full flex-row items-start justify-between">
				<span className="text-text text-[1.1rem] font-medium opacity-80">
					{playerStatus.statusPrompt}
				</span>
				<div>{retryAlert}</div>
			</div>
			<Challengers />
		</div>
	);
}
