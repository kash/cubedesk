import {Attempt, clock, useRemaining} from '@/components/play/daily/useDaily';
import GameExitButton from '@/components/play/game/GameExitButton';
import {DailyScrambleIcon} from '@/components/play/game/GameIcons';
import ScramblePreview from '@/components/play/game/ScramblePreview';
import {SinglePlayerRound, SinglePlayerTitle} from '@/components/play/game/SinglePlayer';
import FirstSolveHint from '@/components/timer/time-display/FirstSolveHint';
import Timer, {useTimerContext} from '@/components/timer/Timer';
import {Dialog, DialogContent} from '@/components/ui/dialog';
import {cn} from '@/util/cn';
import {useEventListener} from '@/util/event_handler';
import {useSettings} from '@/util/hooks/useSettings';
import {toastError} from '@/util/toast';
import {trpc} from '@/util/trpc';
import {Clock} from 'phosphor-react';
import React, {useEffect, useRef} from 'react';
import './daily-timer.css';

interface Props {
	day: number;
	attempt: Attempt;
	offset: number;
	onClose: () => void;
	onFinish: (result: {day: number; ms: number; plusTwo: boolean}) => void;
}

export default function DailyTimer({day, attempt, offset, onClose, onFinish}: Props) {
	const started = useRef<Promise<void> | null>(null);
	const finished = useRef(false);
	const keyboard = useSettings('timer_type') === 'keyboard';
	const inspection = useSettings('inspection');

	useEventListener('startTimerEvent', () => {
		if (started.current) return;
		started.current = trpc.dailyScramble.start.mutate({day});
		void started.current.catch((error) => {
			toastError(error);
			onClose();
		});
	});

	function finish(ms: number, plusTwo = false) {
		if (!started.current || finished.current) return;
		finished.current = true;
		void started.current.then(
			() => onFinish({day, ms, plusTwo}),
			() => {},
		);
	}

	return (
		<Dialog open onOpenChange={onClose}>
			<DialogContent
				fullSize
				noPadding
				hideCloseButton
				aria-describedby={undefined}
				className="overflow-y-auto border-0 [view-transition-name:daily-timer]"
			>
				<SinglePlayerTitle>
					<DailyScrambleIcon className="size-7" /> Daily 3×3
				</SinglePlayerTitle>
				<Timer
					inDialog
					ignorePbEvents
					customLayout={SinglePlayerRound}
					eventType="333"
					scrambleLocked
					hideScrambleActions
					scramble={attempt.scramble}
					solvesFilter={{}}
					headerOptions={{
						hideManualEntry: true,
						hideSessionSelector: true,
						hideNewSession: true,
						hideEventType: true,
						exitButton: <DailyExit />,
					}}
					subTimerActions={keyboard && !inspection ? <Hint /> : null}
					onSolve={(solve) =>
						finish(
							solve.dnf ? 0 : Math.round((solve.raw_time ?? 0) * 1000),
							solve.plus_two,
						)
					}
				>
					<Preparation
						deadline={attempt.startBy + offset}
						onExpire={onClose}
						onCancel={() => finish(0)}
					/>
				</Timer>
			</DialogContent>
		</Dialog>
	);
}

function DailyExit() {
	const {timeStartedAt, finalTime} = useTimerContext();
	return timeStartedAt || (finalTime ?? 0) > 0 ? null : <GameExitButton />;
}

function Hint() {
	const {timeStartedAt, finalTime} = useTimerContext();
	return timeStartedAt || (finalTime ?? 0) > 0 ? null : <FirstSolveHint />;
}

function Preparation({
	deadline,
	onExpire,
	onCancel,
}: {
	deadline: number;
	onExpire: () => void;
	onCancel: () => void;
}) {
	const {solving, finalTime} = useTimerContext();
	const active = useRef(false);
	const remaining = useRemaining(deadline);
	useEffect(() => {
		if (solving) active.current = true;
		else if (active.current && finalTime === -1) onCancel();
		else if (!active.current && !remaining) onExpire();
	}, [solving, finalTime, remaining, onExpire, onCancel]);

	return (
		<div
			className={cn('flex flex-col items-center gap-4', {
				invisible: solving || (finalTime ?? 0) > 0,
			})}
		>
			<ScramblePreview className="size-[min(19dvh,10rem)]" />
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
