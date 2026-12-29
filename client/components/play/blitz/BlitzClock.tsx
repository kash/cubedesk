import BlitzDial from '@/components/play/blitz/BlitzDial';
import BlitzTimes from '@/components/play/blitz/BlitzTimes';
import {useTimerContext} from '@/components/timer/Timer';
import {blitzRemainingMs, blitzScore, BlitzSolve} from '@/shared/blitz';
import {cn} from '@/util/cn';
import {getTimerStore} from '@/util/store/getTimer';
import {Lightning, Pause, Trophy} from 'phosphor-react';
import React, {useEffect, useRef, useState} from 'react';

interface Props {
	solves: BlitzSolve[];
	best: number;
	onExpire: () => void;
	onCancel: (startedAt: number, ms: number) => void;
}

function formatClock(ms: number) {
	const seconds = Math.ceil(ms / 1000);
	return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export default function BlitzClock({solves, best, onExpire, onCancel}: Props) {
	const {timeStartedAt, solving, focusMode} = useTimerContext();
	const start = solving ? timeStartedAt : null;
	const remaining = blitzRemainingMs(solves);
	const score = blitzScore(solves);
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
	return (
		<div
			className={cn('blitz-clock', {
				'is-running': !!start,
				'is-urgent': left <= 10000,
				'is-focused': focusMode,
			})}
		>
			<div className="blitz-instruments">
				<div className="blitz-stat">
					<span>Time left</span>
					<strong role="timer" aria-label="Time left" className="blitz-accent">
						{formatClock(left)}
					</strong>
					<div>
						{start ? (
							<>
								<Lightning weight="fill" className="blitz-accent" /> Running
							</>
						) : (
							<>
								<Pause weight="fill" /> Paused
							</>
						)}
					</div>
				</div>
				{!focusMode && <BlitzDial left={left} solves={solves} />}
				<div className="blitz-stat">
					<span>Solves</span>
					<strong role="status">
						<span key={score} className="inline-block">
							{score}
						</span>
						<span className="sr-only">{score === 1 ? ' solve' : ' solves'}</span>
					</strong>
					<div>
						<Trophy weight="fill" className="text-amber-500" /> Best {best || '—'}
					</div>
				</div>
			</div>
			{!focusMode && (
				<div className="blitz-splits text-text/55 flex min-h-6 items-center justify-center text-sm">
					{solves.length ? (
						<BlitzTimes solves={solves} recent />
					) : (
						<span>Clock pauses between solves</span>
					)}
				</div>
			)}
		</div>
	);
}
