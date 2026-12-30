import {GameContext} from '@/components/play/game/Game';
import {setExistingMatchData} from '@/components/play/match/events/helpers';
import {listenForJoinEvents} from '@/components/play/match/events/join-match';
import {relayOpponentEvents} from '@/components/play/match/events/opponent';
import {listenForConnectEvent} from '@/components/play/match/events/reconnect';
import {listenForTimerEvents} from '@/components/play/match/events/timer';
import {listenForMatchUpdates} from '@/components/play/match/events/update';
import {listenForMatchWarnings} from '@/components/play/match/events/warnings';
import {useMatchContext} from '@/components/play/match/Match';
import {getMatchScramble} from '@/components/timer/helpers/scramble';
import {getEventTypeInfoById} from '@/util/cubes/util';
import React, {ReactNode, useContext, useEffect} from 'react';

interface Props {
	children: ReactNode;
}

export default function Listeners(props: Props) {
	const gameContext = useContext(GameContext);
	const matchContext = useMatchContext();
	const {solveIndex, setScramble, match, eventType} = matchContext;
	const matchId = match?.id;

	useEffect(() => {
		setScramble(null);
		if (!matchId) {
			return;
		}
		let cancelled = false;
		const ct = getEventTypeInfoById(eventType);
		const scrambleTypeId = ct?.scramble ?? eventType;
		const pending = getMatchScramble(scrambleTypeId, matchId, solveIndex);

		void pending.then((scramble) => {
			if (!cancelled) {
				setScramble(scramble);
			}
		});

		return () => {
			cancelled = true;
		};
	}, [solveIndex, matchId, eventType, setScramble]);

	relayOpponentEvents();
	listenForMatchUpdates();
	listenForTimerEvents();
	listenForMatchWarnings();
	listenForConnectEvent();
	listenForJoinEvents();

	useEffect(() => {
		setExistingMatchData(gameContext, matchContext);
	}, [gameContext, matchContext]);

	return <>{props.children}</>;
}
