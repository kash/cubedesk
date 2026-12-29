import {
	getHeadToHeadPlayerStatusInfo,
	getHeadToHeadSolveRowInfo,
} from '@/client/shared/game-logic/head-to-head';
import ScrambleVisual from '@/components/modules/scramble/ScrambleVisual';
import Game from '@/components/play/game/Game';
import MatchModule from '@/components/play/target/MatchModule';
import TargetTimes from '@/components/play/target/TargetTimes';
import {GameType} from '@/shared/match/consts';
import React from 'react';
import {useParams} from 'react-router-dom';

export default function HeadToHead() {
	const {linkCode} = useParams<{linkCode?: string}>();
	return (
		<Game
			key={linkCode}
			loaded
			defaultEventType="333"
			getSolveRowInfo={getHeadToHeadSolveRowInfo}
			getPlayerStatusInfo={getHeadToHeadPlayerStatusInfo}
			gameType={GameType.HEAD_TO_HEAD}
			visual1={<TargetTimes reverse />}
			visual2={<MatchModule />}
			visual3={(context) => (
				<ScrambleVisual scramble={context.scramble} eventType={context.eventType} />
			)}
		/>
	);
}
