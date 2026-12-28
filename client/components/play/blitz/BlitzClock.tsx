import {BlitzIcon} from '@/components/play/game/GameIcons';
import {RootState} from '@/reducers/reducers';
import {BLITZ_DURATION_MS} from '@/shared/blitz';
import {cn} from '@/util/cn';
import {getTimerStore} from '@/util/store/getTimer';
import {Pause, Trophy} from 'phosphor-react';
import React, {useEffect, useRef, useState} from 'react';
import {useSelector} from 'react-redux';

interface Props {
	remaining: number;
	score: number;
	best: number;
	onExpire: () => void;
	onCancel: (startedAt: number, ms: number) => void;
}

function formatClock(ms: number) {
	const seconds = Math.ceil(ms / 1000);
	return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export default function BlitzClock({remaining, score, best, onExpire, onCancel}: Props) {
	const start = useSelector((state: RootState) =>
		state.timer.solving ? state.timer.timeStartedAt : null,
	);
	const previousStart = useRef<Date | null>(null);
	const [now, setNow] = useState(Date.now);

	useEffect(() => {
		const previous = previousStart.current;
		previousStart.current = start;
		if (!start) {
			if (previous && getTimerStore('finalTime') === -1) {
				const ms = Date.now() - previous.getTime();
				if (ms > 0) onCancel(previous.getTime(), ms);
			}
			return;
		}

		const deadline = start.getTime() + remaining;
		const ticker = window.setInterval(() => setNow(Date.now()), 100);
		const timeout = window.setTimeout(() => {
			if (getTimerStore('solving') && getTimerStore('timeStartedAt') === start) onExpire();
		}, deadline - Date.now());
		return () => {
			clearInterval(ticker);
			clearTimeout(timeout);
		};
	}, [start, remaining, onExpire, onCancel]);

	const elapsed = start ? Math.max(0, now - start.getTime()) : 0;
	const left = Math.max(0, remaining - elapsed);
	const urgent = left <= 10000;

	return (
		<div className="pointer-events-none absolute inset-x-0 top-0 z-20 select-none">
			<div className="bg-tmo-module/10 h-1.5">
				<div
					className={cn('h-full origin-left bg-violet-500', {'bg-error': urgent})}
					style={{transform: `scaleX(${left / BLITZ_DURATION_MS})`}}
				/>
			</div>
			<div className="mx-auto flex max-w-3xl items-center justify-between gap-3 py-4 pr-14 pl-4 sm:py-6 sm:pl-12">
				<div className="hidden items-center gap-2 text-xl font-medium sm:flex">
					<BlitzIcon className="size-7" /> Blitz
				</div>
				<div className="flex items-center gap-2">
					<span
						role="timer"
						aria-label="Time left"
						className={cn('text-3xl font-semibold tabular-nums sm:text-4xl', {
							'text-error': urgent,
						})}
					>
						{formatClock(left)}
					</span>
					{!start && (
						<span className="text-text/60 flex items-center gap-1 text-sm">
							<Pause weight="fill" /> Paused
						</span>
					)}
				</div>
				<div className="flex items-center gap-4 tabular-nums">
					<span role="status" className="text-lg font-medium">
						{score} {score === 1 ? 'solve' : 'solves'}
					</span>
					{best > 0 && (
						<span className="text-text/60 hidden items-center gap-1.5 text-sm sm:flex">
							<Trophy weight="fill" className="text-amber-500" /> Best {best}
						</span>
					)}
				</div>
			</div>
		</div>
	);
}
