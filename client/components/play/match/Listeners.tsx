import {GameContext} from '@/components/play/game/Game';
import {setExistingMatchData} from '@/components/play/match/events/helpers';
import {listenForJoinEvents} from '@/components/play/match/events/join-match';
import {handleOpenMatchLink} from '@/components/play/match/events/open-match';
import {relayOpponentEvents} from '@/components/play/match/events/opponent';
import {listenForConnectEvent} from '@/components/play/match/events/reconnect';
import {listenForTimerEvents} from '@/components/play/match/events/timer';
import {listenForMatchUpdates} from '@/components/play/match/events/update';
import {listenForMatchWarnings} from '@/components/play/match/events/warnings';
import {useMatchContext} from '@/components/play/match/Match';
import {getMatchScramble, getNewScramble} from '@/components/timer/helpers/scramble';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {useMe} from '@/util/hooks/useMe';
import {toastError} from '@/util/toast';
import React, {ReactNode, useContext, useEffect} from 'react';

interface Props {
	children: ReactNode;
}

export default function Listeners(props: Props) {
	const me = useMe();
	const gameContext = useContext(GameContext);
	const matchContext = useMatchContext();
	const {solveIndex, matchLoaded, setScramble, match, eventType} = matchContext;
	const matchId = match?.id;

	useEffect(() => {
		let cancelled = false;
		const ct = getEventTypeInfoById(eventType);
		const scrambleTypeId = ct?.scramble ?? eventType;
		const pending = matchId
			? getMatchScramble(scrambleTypeId, matchId, solveIndex)
			: getNewScramble(scrambleTypeId);

		void pending.then((scramble) => {
			if (!cancelled) {
				setScramble(scramble);
			}
		});

		return () => {
			cancelled = true;
		};
	}, [solveIndex, matchId, eventType, setScramble]);

	handleOpenMatchLink();
	relayOpponentEvents();
	listenForMatchUpdates();
	listenForTimerEvents();
	listenForMatchWarnings();
	listenForConnectEvent();
	listenForJoinEvents();

	setExistingMatchData(me, gameContext, matchContext).catch(() => toastError('Invalid match link'));

	matchLoaded.current = true;

	return <>{props.children}</>;
}
