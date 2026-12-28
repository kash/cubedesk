import {getMatchPath} from '@/components/play/helpers/links';
import {useLobby} from '@/components/play/match/match-popup/useLobby';
import WarmupTimer, {WarmupStats} from '@/components/play/match/match-popup/WarmupTimer';
import {Button} from '@/components/ui/button';
import {DialogContent, DialogDescription, DialogTitle} from '@/components/ui/dialog';
import {RootState} from '@/reducers/reducers';
import {cn} from '@/util/cn';
import {Check, CheckCircle, Clock, Lightning, Sword} from 'phosphor-react';
import React, {useEffect, useRef, useState} from 'react';
import {useSelector} from 'react-redux';
import {useHistory} from 'react-router-dom';

const endMessages = {
	expired: 'Search expired after 5 minutes',
	timeout: 'Ready check timed out',
	opponentLeft: 'Your opponent left',
	replaced: 'You joined on another device',
	failed: 'Couldn’t connect to the lobby',
	disconnected: 'Connection lost',
	cancelled: 'Search cancelled',
};

export default function Lobby({onClose}: {onClose: () => void}) {
	const history = useHistory();
	const dialog = useRef<HTMLDivElement>(null);
	const [times, setTimes] = useState<number[]>([]);
	const active = useSelector(({timer}: RootState) =>
		Boolean(
			timer.timeStartedAt ||
			timer.spaceTimerStarted ||
			timer.inInspection ||
			timer.manualTime ||
			timer.smartCanStart,
		),
	);
	const {lobby, ready, rejoin, cancel} = useLobby(active);
	const found = lobby.status === 'found';
	const ended = lobby.status === 'ended';

	useEffect(() => {
		if (lobby.status === 'ended' && lobby.reason === 'cancelled' && !active) {
			onClose();
		} else if (lobby.status === 'started') {
			onClose();
			history.push(getMatchPath(lobby.linkCode));
		}
	}, [lobby, history, onClose, active]);

	useEffect(() => {
		if (!found) return;
		const previous = document.title;
		document.title = 'Opponent found! · CubeDesk';
		return () => {
			document.title = previous;
		};
	}, [found]);

	function finishWarmup(time: number) {
		setTimes((current) => [...current, time]);
		ready();
	}

	function cancelSearch() {
		if (ended || (!active && !(found && lobby.ready))) {
			onClose();
			return;
		}
		cancel();
		dialog.current?.focus();
	}

	const title = found
		? 'Opponent found!'
		: ended
			? endMessages[lobby.reason]
			: lobby.status === 'cooldown'
				? 'Queue paused after two early exits'
				: lobby.status === 'searching'
					? 'Looking for an opponent'
					: lobby.status === 'started'
						? 'Starting match…'
						: 'Joining lobby…';

	return (
		<DialogContent
			ref={dialog}
			width={520}
			className="my-4 rounded-2xl p-4 sm:my-[10vh] sm:p-6"
			hideCloseButton
			closeOnEscape
			onOpenAutoFocus={(event) => {
				event.preventDefault();
				dialog.current?.focus();
			}}
			onEscapeKeyDown={(event) => {
				if (active || (found && lobby.ready)) {
					event.preventDefault();
					if (!active) cancel();
				}
			}}
		>
			<div className="bg-background sticky top-0 z-10 flex items-center gap-3">
				<div
					className={cn(
						'flex size-10 shrink-0 items-center justify-center rounded-full bg-amber-400/10 text-amber-500',
						{
							'bg-success/15 text-success': found,
							'bg-text/10 text-text/60': ended,
						},
					)}
				>
					{found ? (
						<Sword weight="fill" className="size-6" />
					) : ended ? (
						<Clock weight="bold" className="size-5" />
					) : (
						<Lightning weight="fill" className="size-6" />
					)}
				</div>
				<div className="min-w-0 flex-1">
					<DialogTitle aria-live="polite" className="text-base leading-tight sm:text-lg">
						{title}
					</DialogTitle>
					<DialogDescription className="text-text/60 mt-1 text-sm">
						{found ? (
							<span className="flex gap-1">
								<span className="truncate">vs. {lobby.opponent}</span>
								<span>·</span>
								<QueueClock deadline={lobby.deadline} />
							</span>
						) : lobby.status === 'cooldown' ? (
							<>
								Search resumes automatically ·{' '}
								<QueueClock deadline={lobby.deadline} />
							</>
						) : (
							<>
								1v1 · 3×3
								{lobby.status === 'searching' && (
									<>
										{' '}
										· <QueueClock since={lobby.since} />
									</>
								)}
							</>
						)}
					</DialogDescription>
				</div>
				<Button variant="secondary" size="sm" onClick={cancelSearch}>
					{ended ? 'Close' : 'Cancel'}
				</Button>
			</div>
			{ended && (
				<Button
					className="mt-4 w-full"
					onClick={() => {
						dialog.current?.focus();
						rejoin();
					}}
				>
					Rejoin queue
				</Button>
			)}
			{found && (
				<div
					role="status"
					className="bg-success/10 border-success/30 motion-safe:animate-in motion-safe:zoom-in-95 mt-5 rounded-xl border p-4 text-center"
				>
					{active ? (
						<p className="text-sm font-medium">
							Finish your warm-up to join the match.
						</p>
					) : lobby.ready ? (
						<p className="flex items-center justify-center gap-2 text-sm font-medium">
							<CheckCircle className="text-success size-5" weight="fill" />
							Waiting for {lobby.opponent} to get ready…
						</p>
					) : (
						<Button className="w-full" size="lg" onClick={ready}>
							<Check weight="bold" /> I’m ready
						</Button>
					)}
				</div>
			)}
			{(!found || active) && lobby.status !== 'started' && (
				<div className="border-text/10 bg-text/[0.035] mt-5 rounded-xl border px-4 pt-3 pb-4 sm:px-5">
					<WarmupTimer onWarmupTime={finishWarmup} />
					<WarmupStats times={times} />
				</div>
			)}
		</DialogContent>
	);
}

function QueueClock({since, deadline}: {since?: number; deadline?: number}) {
	const [now, setNow] = useState(Date.now);
	useEffect(() => {
		const interval = setInterval(() => setNow(Date.now()), 500);
		return () => clearInterval(interval);
	}, []);
	if (deadline)
		return (
			<span className="shrink-0 tabular-nums">
				{Math.max(0, Math.ceil((deadline - now) / 1000))}s left
			</span>
		);
	const seconds = Math.max(0, Math.floor((now - (since ?? now)) / 1000));
	return (
		<span className="tabular-nums">
			{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')} in queue
		</span>
	);
}
