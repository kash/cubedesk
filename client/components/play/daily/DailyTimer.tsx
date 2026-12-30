import {Attempt, clock, useRemaining} from '@/components/play/daily/useDaily';
import GameExitButton from '@/components/play/game/GameExitButton';
import {DailyScrambleIcon} from '@/components/play/game/GameIcons';
import ScramblePreview from '@/components/play/game/ScramblePreview';
import {SinglePlayerRound, SinglePlayerTitle} from '@/components/play/game/SinglePlayer';
import Timer, {useTimerContext} from '@/components/timer/Timer';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogTitle} from '@/components/ui/dialog';
import {cn} from '@/util/cn';
import {toastError} from '@/util/toast';
import {trpc} from '@/util/trpc';
import {Clock, Play} from 'phosphor-react';
import React, {ReactNode, useEffect, useRef} from 'react';
import './daily-timer.css';

type Finish = Parameters<typeof trpc.dailyScramble.finish.mutate>[0];

interface Props {
	day: number;
	attempt: Attempt | null;
	offset: number;
	pending: boolean;
	onReveal: (deviceId: string) => void;
	onClose: () => void;
	onFinish: (result: Finish) => void;
}

export default function DailyTimer({
	day,
	attempt,
	offset,
	pending,
	onReveal,
	onClose,
	onFinish,
}: Props) {
	const started = useRef<Promise<void> | null>(null);
	const finished = useRef(false);

	function start(deviceId: string) {
		if (started.current) return;
		started.current = trpc.dailyScramble.start.mutate({day, deviceId});
		void started.current.catch((error) => {
			toastError(error);
			onClose();
		});
	}

	function finish(solution: Finish['solution']) {
		if (!started.current || finished.current) return;
		finished.current = true;
		void started.current.then(
			() => onFinish({day, solution}),
			() => {},
		);
	}

	return (
		<Dialog open onOpenChange={onClose}>
			<DialogContent
				fullSize={!!attempt}
				noPadding={!!attempt}
				hideCloseButton={!!attempt}
				aria-describedby={undefined}
				className={
					attempt
						? 'overflow-y-auto border-0 [view-transition-name:daily-timer]'
						: 'max-w-md'
				}
			>
				{attempt ? (
					<SinglePlayerTitle>
						<DailyScrambleIcon className="size-7" /> Daily 3×3
					</SinglePlayerTitle>
				) : (
					<DialogTitle>Set up your 3×3 smart cube</DialogTitle>
				)}
				<Timer
					inDialog
					ignorePbEvents
					smartCubeOnly
					customLayout={DailyLayout}
					eventType="333"
					scrambleLocked
					hideTime={!attempt}
					hideScrambleActions
					scramble={attempt?.scramble ?? ''}
					solvesFilter={{}}
					headerOptions={{
						hideManualEntry: true,
						hideTimerType: true,
						hideInspection: true,
						hideSessionSelector: true,
						hideNewSession: true,
						hideEventType: true,
						exitButton: <DailyExit />,
					}}
					onSolve={(solve) =>
						finish(
							!solve.dnf &&
								solve.is_smart_cube &&
								solve.smart_device_id &&
								solve.smart_turns
								? {deviceId: solve.smart_device_id, turns: solve.smart_turns}
								: null,
						)
					}
				>
					{attempt ? (
						<Preparation
							deadline={attempt.startBy + offset}
							onStart={start}
							onExpire={onClose}
							onCancel={() => finish(null)}
						/>
					) : (
						<Setup pending={pending} onReveal={onReveal} />
					)}
				</Timer>
			</DialogContent>
		</Dialog>
	);
}

function DailyLayout({children}: {children: ReactNode}) {
	const {scramble, smartCubeConnected, smartCubePuzzle} = useTimerContext();
	return (
		<SinglePlayerRound
			setup={!scramble}
			hideScramble={!smartCubeConnected || smartCubePuzzle !== '333'}
			className={cn({'mt-4 flex flex-col items-center gap-5 text-center': !scramble})}
		>
			{children}
		</SinglePlayerRound>
	);
}

function Setup({pending, onReveal}: Pick<Props, 'pending' | 'onReveal'>) {
	const {smartCubeConnected, smartCubePuzzle, smartDeviceId, smartCubeNeedsSolve, smartTurns} =
		useTimerContext();
	const wrongCube = smartCubeConnected && smartCubePuzzle !== '333';
	const unsolved = smartCubeNeedsSolve || smartTurns.length > 0;
	const ready = smartCubeConnected && !wrongCube && !!smartDeviceId && !unsolved;

	return (
		<>
			<p role="status" className="text-text/70 max-w-sm text-sm leading-relaxed">
				{wrongCube
					? 'Disconnect this cube and connect a 3×3 smart cube to play.'
					: !smartCubeConnected
						? 'Connect a solved 3×3 smart cube. Your attempt starts when you reveal the scramble.'
						: unsolved
							? 'Solve your cube before revealing the scramble.'
							: 'You’ll have two minutes to scramble and start. Your first move starts the timer. Disconnecting during the solve counts as a DNF.'}
			</p>
			{ready && (
				<Button size="lg" onClick={() => onReveal(smartDeviceId)} disabled={pending}>
					<Play weight="fill" />
					{pending ? 'Preparing…' : 'Reveal scramble'}
				</Button>
			)}
		</>
	);
}

function DailyExit() {
	const {timeStartedAt, finalTime} = useTimerContext();
	return timeStartedAt || (finalTime ?? 0) > 0 ? null : <GameExitButton />;
}

function Preparation({
	deadline,
	onStart,
	onExpire,
	onCancel,
}: {
	deadline: number;
	onStart: (deviceId: string) => void;
	onExpire: () => void;
	onCancel: () => void;
}) {
	const {solving, finalTime, smartDeviceId, smartCubeConnected, smartCubePuzzle} =
		useTimerContext();
	const active = useRef(false);
	const remaining = useRemaining(deadline);
	useEffect(() => {
		if (solving && !active.current) {
			active.current = true;
			onStart(smartDeviceId);
		} else if (active.current && finalTime === -1) onCancel();
		else if (!active.current && !remaining) onExpire();
	}, [solving, finalTime, remaining, smartDeviceId, onStart, onExpire, onCancel]);

	return (
		<div
			className={cn('flex flex-col items-center gap-4', {
				invisible: solving || (finalTime ?? 0) > 0,
			})}
		>
			{smartCubeConnected && smartCubePuzzle === '333' && (
				<ScramblePreview className="size-[min(19dvh,10rem)]" />
			)}
			<div
				className={cn(
					'text-text/65 flex items-center gap-2 text-sm font-medium tabular-nums',
					{'text-error': remaining <= 15},
				)}
			>
				<Clock weight="bold" /> Start within {clock(remaining).slice(3)}
			</div>
		</div>
	);
}
