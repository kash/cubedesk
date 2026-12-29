import {reactState} from '@/@types/react';
import {PlayerStatus} from '@/client/shared/match/types';
import GameCard from '@/components/play/game/GameCard';
import GameChallenger from '@/components/play/game/GameChallenger';
import GameTimer from '@/components/play/game/GameTimer';
import {getExistingMatch} from '@/components/play/helpers/match';
import TargetSessions from '@/components/play/target/target-sessions/TargetSessions';
import {getNewScramble, prepareScramble} from '@/components/timer/helpers/scramble';
import {Dialog, DialogContent} from '@/components/ui/dialog';
import {GameType, isMatchType} from '@/shared/match/consts';
import {ClientMatch} from '@/types/match';
import {MatchSolve} from '@/types/solve';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {useMe} from '@/util/hooks/useMe';
import React, {createContext, ReactNode, useEffect, useState} from 'react';
import {useRouteMatch} from 'react-router-dom';

export interface GameSolveRow {
	id: string;
	index: number;
	indexText: string;
	solveStatus: PlayerStatus;
	solveTime?: number;
	solve: MatchSolve;
	targetTime?: number;
	solveDescription?: string;
}

export interface PlayerStatusInfo {
	status: PlayerStatus;
	statusBody: string;
	points: number;
	statusSubHeader?: string;
	statusPrompt: string;
}

export type SolveRowInfo = (
	myId: string,
	timeIndex: number,
	solves: MatchSolve[],
	match?: ClientMatch,
) => GameSolveRow;
export type PlayerStatusFn = (
	myId: string,
	timeIndex: number,
	solves: MatchSolve[],
	match?: ClientMatch,
) => PlayerStatusInfo;

interface GameProps {
	gameType: Exclude<GameType, GameType.BLITZ>;
	defaultEventType: string;
	loaded: boolean;
	getMetaId?: (timeIndex: number) => string;
	getScramble?: (timeIndex: number) => string;
	getPlayerStatusInfo: PlayerStatusFn;
	getSolveRowInfo: SolveRowInfo;
	visual1?: ReactNode;
	visual2?: ReactNode;
	visual3?: (context: IGameContext) => ReactNode;
}

export interface IGameContext extends GameProps {
	// State
	showTimer: boolean;
	setShowTimer: reactState<boolean>;
	timeIndex: number;
	setTimeIndex: reactState<number>;
	scramble: string;
	setScramble: reactState<string>;
	solves: MatchSolve[];
	setSolves: reactState<MatchSolve[]>;
	sessionId: string | null;
	setSessionId: reactState<string | null>;
	matchOpen: boolean;
	setMatchOpen: reactState<boolean>;
	eventType: string;
	setEventType: reactState<string>;

	// More
	startGame: () => void;
	closeTimer: () => void;
	linkCode?: string;
	updateScramble: () => void;
	retrySolve: () => void;
}

export const GameContext = createContext<IGameContext>({} as IGameContext);

export default function Game(props: GameProps) {
	const [targetSessionsDialog, setTargetSessionsDialog] = React.useState<React.ComponentProps<
		typeof TargetSessions
	> | null>(null);

	interface MatchParams {
		linkCode?: string;
	}

	const {getScramble, defaultEventType, gameType, loaded} = props;
	const multiplayer = isMatchType(gameType);

	if (!loaded) {
		return null;
	}

	const me = useMe();

	const [eventType, setEventType] = useState(defaultEventType);
	const [showTimer, setShowTimer] = useState(false);
	const [timeIndex, setTimeIndex] = useState(0);
	const [scramble, setScramble] = useState('');
	const [solves, setSolves] = useState<MatchSolve[]>([]);
	const [sessionId, setSessionId] = useState<string | null>(null);
	const [matchOpen, setMatchOpen] = useState(false);

	const routeMatch = useRouteMatch<MatchParams>();
	const linkCode = multiplayer ? routeMatch.params.linkCode : undefined;

	function loadScramble(event: string, index: number) {
		if (getScramble) {
			setScramble(getScramble(index));
			return;
		}

		const ct = getEventTypeInfoById(event);
		void getNewScramble(ct?.scramble ?? event).then(setScramble);
	}

	useEffect(() => {
		if (!multiplayer) {
			if (!getScramble) {
				prepareScramble(
					getEventTypeInfoById(defaultEventType)?.scramble ?? defaultEventType,
				);
			}
			return;
		}

		getExistingMatch(me.id, linkCode, true).then((existingMatch) => {
			if (existingMatch) {
				setEventType(
					existingMatch.match_session?.game_options?.event_type || defaultEventType,
				);
				setMatchOpen(true);
			}
		});
	}, [defaultEventType, getScramble, linkCode, me.id, multiplayer]);

	function updateScramble() {
		if (!multiplayer) loadScramble(eventType, timeIndex);
	}

	function startGame() {
		setShowTimer(true);
		setSessionId(null);
		setTimeIndex(0);
		setSolves([]);
		setMatchOpen(false);
		setScramble('');
		loadScramble(eventType, 0);
	}

	function closeTimer() {
		setShowTimer(false);
		setSessionId(null);
		setTimeIndex(0);
		setSolves([]);
		setMatchOpen(false);
		setScramble('');
	}

	// TODO FUTURE handle this on the DB side
	function retrySolve() {
		const failed = solves.at(-1);
		if (!failed) return;
		setScramble(failed.scramble);
		setTimeIndex(solves.length - 1);
		setSolves(solves.slice(0, -1));
	}

	const contextValue: IGameContext = {
		...props,
		eventType,
		setEventType,
		showTimer,
		setShowTimer,
		timeIndex,
		setTimeIndex,
		scramble,
		setScramble,
		solves,
		setSolves,
		sessionId,
		setSessionId,
		matchOpen,
		setMatchOpen,
		linkCode,
		closeTimer,
		updateScramble,
		startGame,
		retrySolve,
	};

	return (
		<>
			<GameContext.Provider value={contextValue}>
				<GameTimer />
				{multiplayer ? (
					<GameChallenger />
				) : (
					<GameCard gameType={gameType} onClick={startGame} />
				)}
			</GameContext.Provider>
			<Dialog
				open={targetSessionsDialog !== null}
				onOpenChange={(open) => {
					if (!open) {
						setTargetSessionsDialog(null);
					}
				}}
			>
				{targetSessionsDialog && (
					<DialogContent>
						<TargetSessions {...targetSessionsDialog} />
					</DialogContent>
				)}
			</Dialog>
		</>
	);
}
