import {
	getEliminationPlayerStatus,
	getEliminationSolveRowInfo,
} from '@/client/shared/game-logic/elimination';
import Game from '@/components/play/game/Game';
import {GameType} from '@/shared/match/consts';
import React from 'react';

export default function Elimination() {
	return (
		<Game
			loaded
			defaultEventType="333"
			getSolveRowInfo={getEliminationSolveRowInfo}
			getPlayerStatusInfo={getEliminationPlayerStatus}
			gameType={GameType.ELIMINATION}
		/>
	);
}
