import type {MatchType} from '@/shared/match/consts';
import {reactState} from '@/@types/react';
import {MatchConst} from '@/client/shared/match/consts';
import {copyText} from '@/components/common/CopyText';
import ActionMenu from '@/components/common/inputs/ActionMenu';
import ChatBox, {useMatchChat} from '@/components/modules/chat/ChatBox';
import History from '@/components/modules/history/History';
import {GameContext} from '@/components/play/game/Game';
import {getMatchUrl} from '@/components/play/helpers/links';
import DuelPanel, {CompactScore} from '@/components/play/match/DuelPanel';
import {getDuel} from '@/components/play/match/helpers/rounds';
import {updateMatchState} from '@/components/play/match/helpers/state';
import Listeners from '@/components/play/match/Listeners';
import MatchOver from '@/components/play/match/match-over/MatchOver';
import {ChallengerProps} from '@/components/play/target/challengers/Challenger';
import {TimerProps} from '@/components/timer/@types/interfaces';
import Timer from '@/components/timer/Timer';
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogHeader, DialogTitle} from '@/components/ui/dialog';
import {ClientMatch as MatchSchema} from '@/types/match';
import {MatchSession} from '@/types/match';
import {MatchSolve, Solve} from '@/types/solve';
import {PublicUserAccount} from '@/types/user';
import {useMe} from '@/util/hooks/useMe';
import {isSocketConnected, socketClient} from '@/util/socket/socketio';
import {toastError, toastSuccess} from '@/util/toast';
import {Copy, Flag, LinkSimple} from 'phosphor-react';
import React, {createContext, useCallback, useContext, useEffect, useRef, useState} from 'react';

interface MatchProps {
	matchPath: string;
	matchType: MatchType;
	linkCode: string;
	onClose: () => void;
	minPlayers: number;
	maxPlayers: number;
	updateSolves: (solves: MatchSolve[]) => void;
	eventType: string;
	solveIndex: number;
	onSolve: (solve: Solve, match?: MatchSchema) => void;
	timerParams: TimerProps;
}

export interface IMatchContext extends MatchProps {
	// State
	scramble: string | null;
	setScramble: reactState<string | null>;
	inGame: boolean;
	setInGame: reactState<boolean>;
	matchOver: boolean;
	setMatchOver: reactState<boolean>;
	challengers: ChallengerProps[];
	timerDisabled: boolean;
	setTimerDisabled: reactState<boolean>;
	spectateQueueSize: number;
	setSpectateQueueSize: reactState<number>;
	setRematchPlayers: reactState<PublicUserAccount[]>;
	spectating: boolean;
	setSpectating: reactState<boolean>;
	hideTimer: boolean;
	setHideTimer: reactState<boolean>;
	match: MatchSchema | null;
	setMatch: reactState<MatchSchema | null>;
	matchSession: MatchSession | null;
	setMatchSession: reactState<MatchSession | null>;

	// More
	winnerId: React.MutableRefObject<string>;
	watchingPlayerId: React.MutableRefObject<string>;
	matchLoaded: React.MutableRefObject<boolean>;
	exitMatch: () => void;
}

export const MatchContext = createContext<IMatchContext | null>(null);

export function useMatchContext(): IMatchContext {
	const ctx = useContext(MatchContext);
	if (!ctx) {
		throw new Error('useMatchContext must be used within MatchContext.Provider');
	}
	return ctx;
}

export default function Match(props: MatchProps) {
	const resultsDialog = useRef<HTMLDivElement>(null);
	const [showResults, setShowResults] = useState(false);
	const [footerHidden, setFooterHidden] = useState(false);
	const [exitAction, setExitAction] = useState<
		'playerResignedMatch' | 'playerAbortedMatch' | null
	>(null);
	const [historyDialog, setHistoryDialog] = React.useState<{
		props: React.ComponentProps<typeof History>;
		width: number;
		title: React.ReactNode;
	} | null>(null);

	const {linkCode, matchType, matchPath, onSolve, timerParams} = props;

	const gameContext = useContext(GameContext);
	const matchLoaded = useRef(false);

	const [scramble, setScramble] = useState<string | null>(null);
	const [matchOver, setMatchOver] = useState<boolean>(false);

	const [inGame, setInGame] = useState(false);
	const [timerDisabled, setTimerDisabled] = useState(false);
	const [spectateQueueSize, setSpectateQueueSize] = useState(0);
	const [rematchPlayers, setRematchPlayers] = useState<PublicUserAccount[]>([]);
	const [spectating, setSpectating] = useState(
		!!(linkCode && linkCode.startsWith(MatchConst.SPECTATE_LINK_CODE_PREFIX)),
	);
	const [hideTimer, setHideTimer] = useState(false);
	const [match, setMatch] = useState<MatchSchema | null>(null);
	const [matchSession, setMatchSession] = useState<MatchSession | null>(null);

	const winnerId = useRef('');
	const watchingPlayerId = useRef('');

	const me = useMe();

	const exitMatch = useCallback(() => {
		history.replaceState({}, '', window.location.origin + matchPath);
		window.location.reload();
	}, [matchPath]);

	const participant = match?.participants?.find((p) => p.user_id === me.id);
	const canResign =
		!!participant && !participant.lost && !spectating && !!match?.started_at && !match.ended_at;
	const activeMatchId = canResign ? match.id : null;
	const anySolves = match?.participants?.some((p) => p.solves?.length || p.has_pending_solve);
	const messages = useMatchChat(matchSession);
	const duel = match && getDuel(match, spectating ? '' : me.id, matchSession);

	useEffect(() => {
		if (exitAction === 'playerAbortedMatch' && anySolves) {
			setExitAction(null);
			toastError('A solve was saved. Resigning now counts as a loss.');
		}
	}, [anySolves, exitAction]);

	useEffect(() => {
		if (matchOver) {
			setExitAction(null);
			setShowResults(true);
		}
	}, [matchOver]);

	useEffect(() => {
		if (!activeMatchId) return;
		const heartbeatInterval = setInterval(() => {
			socketClient().volatile.emit('matchHeartbeat', activeMatchId);
		}, 2000);
		return () => clearInterval(heartbeatInterval);
	}, [activeMatchId]);

	function clickChallengerActionButton(challenger: PublicUserAccount, solves: MatchSolve[]) {
		setHistoryDialog({
			props: {
				disabled: true,
				solves,
				publicUser: challenger.id === me.id ? undefined : challenger,
			},
			width: 600,
			title: `${challenger.username}'s Times`,
		});
	}

	function getChallengers() {
		const challengers: ChallengerProps[] = [];

		if (!match || !match.participants || !match.participants.length) {
			return challengers;
		}

		for (const player of match.participants) {
			if (!player.user) {
				continue;
			}

			const challengerProps: ChallengerProps = {
				solves: player.solves || [],
				challenger: player.user,
				onSelect: (userId: string) => {
					watchingPlayerId.current = userId;
					updateMatchState(
						match,
						matchOver,
						watchingPlayerId.current,
						gameContext,
						setMatch,
						setMatchSession,
						setMatchOver,
						true,
					);
				},
				selectedChallengerId: watchingPlayerId.current,
				winnerId: winnerId.current,
				selectable: !!spectating,
				clickChallengerActionButton,
			};

			if (player.user_id === me.id) {
				challengers.unshift(challengerProps);
			} else {
				challengers.push(challengerProps);
			}
		}

		return challengers;
	}

	async function matchOnSolve(solve: Solve) {
		if (!match || !canResign) return;
		try {
			await onSolve({...solve, match_id: match.id}, match);
		} catch (error) {
			setTimerDisabled(false);
			toastError(
				error instanceof Error ? error.message : 'Could not save this round. Try again.',
			);
		}
	}

	async function copySpectateLink() {
		if (!match?.spectate_code) {
			return;
		}
		const link = getMatchUrl(match.spectate_code);
		if (!(await copyText(link))) return;
		toastSuccess('Successfully copied Spectate link');
	}

	async function copyPlayLink() {
		if (!match?.link_code) {
			return;
		}
		const link = getMatchUrl(match.link_code);
		if (!(await copyText(link))) return;
		toastSuccess('Successfully copied Play link');
	}

	// Timer
	let timer: React.ReactNode = null;

	const resigning = exitAction === 'playerResignedMatch';
	const incomingRematch = !spectating && rematchPlayers.some((player) => player.id !== me.id);

	const params: TimerProps = {
		...timerParams,
		mobileFooter: duel
			? {hidden: footerHidden, onToggle: () => setFooterHidden((hidden) => !hidden)}
			: undefined,
		headerOptions: {
			...timerParams.headerOptions,
			hideManualEntry: !!match?.match_session?.rated,
			customHeadersLeft: (
				<>
					{canResign && (
						<Button
							variant="outline"
							className="text-error h-10 px-3"
							onClick={() =>
								setExitAction(
									anySolves ? 'playerResignedMatch' : 'playerAbortedMatch',
								)
							}
						>
							<Flag weight="fill" /> Resign
						</Button>
					)}
					{duel && match && (
						<CompactScore match={match} duel={duel} messages={messages} />
					)}
					{matchOver && (
						<Button onClick={() => setShowResults(true)}>
							{incomingRematch ? 'Rematch requested' : 'Results'}
						</Button>
					)}
					<ActionMenu
						openLeft
						noMargin
						triggerProps={{'aria-label': 'Share match'}}
						icon={<LinkSimple weight="bold" />}
						options={[
							{
								text: 'Copy Spectate Link',
								icon: <Copy weight="bold" />,
								onClick: copySpectateLink,
							},
							{
								text: 'Copy Play Link',
								icon: <Copy weight="bold" />,
								hidden: !match?.link_code,
								onClick: copyPlayLink,
							},
						]}
					/>
				</>
			),
		},
	};

	if (
		!canResign ||
		timerDisabled ||
		!scramble ||
		winnerId.current ||
		match?.ended_at ||
		!isSocketConnected()
	) {
		params.disabled = true;
	}

	if (spectating) {
		params.hideTime = true;
	}

	if (match) {
		let timerBody = <div />;

		if (!hideTimer) {
			const footerModules = params.timerCustomFooterModules ?? [];
			params.timerCustomFooterModules = [
				...(duel ? [] : footerModules.slice(0, -1)),
				{
					hideAllOptions: true,
					customBody: () => ({
						module: duel ? (
							<DuelPanel match={match} duel={duel} messages={messages} />
						) : (
							<ChatBox
								match={match}
								messages={messages}
								disabled={spectating || !participant}
							/>
						),
					}),
				},
			];

			timerBody = (
				<Timer
					{...params}
					onSolve={matchOnSolve}
					scramble={params.disabled ? ' ' : scramble || ''}
					disabled={!!params.disabled || !!spectating}
					hideScramble={!!params.disabled}
				/>
			);
		}

		timer = (
			<Dialog
				open
				onOpenChange={(open) => {
					if (!open) exitMatch();
				}}
			>
				<DialogContent
					width={1500}
					noPadding={!!duel}
					overflowHidden
					fullSize
					hideCloseButton={canResign}
					className={canResign ? undefined : 'pr-12'}
				>
					<DialogTitle className="sr-only">Match timer</DialogTitle>
					{timerBody}
				</DialogContent>
			</Dialog>
		);
	}

	const context: IMatchContext = {
		...props,
		scramble,
		setScramble,
		watchingPlayerId,
		inGame,
		setInGame,
		matchOver,
		setMatchOver,
		timerDisabled,
		exitMatch,
		setTimerDisabled,
		spectateQueueSize,
		challengers: getChallengers(),
		setSpectateQueueSize,
		setRematchPlayers,
		spectating,
		winnerId,
		setSpectating,
		matchLoaded,
		hideTimer,
		setHideTimer,
		match,
		setMatch,
		matchSession,
		setMatchSession,
	};

	return (
		<>
			<MatchContext.Provider value={context}>
				<Listeners>
					<div>{timer}</div>
				</Listeners>
			</MatchContext.Provider>
			<AlertDialog
				open={!!exitAction && canResign}
				onOpenChange={(open) => {
					if (!open) setExitAction(null);
				}}
			>
				<AlertDialogContent>
					<AlertDialogTitle>
						{resigning ? 'Resign this match?' : 'Leave before the first solve?'}
					</AlertDialogTitle>
					<AlertDialogDescription>
						{resigning
							? 'Resigning counts as a loss.'
							: 'No one has saved a solve. Leaving now cancels the match without a win, loss or rating change.'}
					</AlertDialogDescription>
					<div className="flex justify-end gap-3">
						<AlertDialogCancel>Keep playing</AlertDialogCancel>
						<AlertDialogAction asChild>
							<Button
								variant="destructive"
								onClick={() => {
									if (activeMatchId && exitAction)
										socketClient().emit(exitAction, activeMatchId);
								}}
							>
								{resigning ? 'Resign' : 'Leave match'}
							</Button>
						</AlertDialogAction>
					</div>
				</AlertDialogContent>
			</AlertDialog>
			<Dialog
				open={showResults}
				onOpenChange={(open) => {
					if (!open && match && rematchPlayers.some((player) => player.id === me.id)) {
						socketClient().emit('playerLeftRematchQueue', match.id);
					}
					setShowResults(open);
				}}
			>
				{match && (
					<DialogContent
						width={duel ? 540 : 460}
						className="my-4 rounded-2xl p-4 sm:my-8 sm:p-6"
						onOpenAutoFocus={(event) => {
							event.preventDefault();
							resultsDialog.current?.focus();
						}}
						ref={resultsDialog}
					>
						<DialogTitle className="sr-only">Match results</DialogTitle>
						<MatchOver
							duel={duel}
							latestMessage={messages.at(-1)}
							match={match}
							matchType={matchType}
							exitMatch={exitMatch}
							rematchPlayers={rematchPlayers}
							spectating={spectating}
						/>
					</DialogContent>
				)}
			</Dialog>
			<Dialog
				open={historyDialog !== null}
				onOpenChange={(open) => {
					if (!open) {
						setHistoryDialog(null);
					}
				}}
			>
				{historyDialog && (
					<DialogContent width={historyDialog.width}>
						<DialogHeader title={historyDialog.title} />
						<History {...historyDialog.props} />
					</DialogContent>
				)}
			</Dialog>
		</>
	);
}
