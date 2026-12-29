import {COLOR_MAP} from '@/components/modules/scramble/ScrambleVisual';
import {getNewScramble} from '@/components/timer/helpers/scramble';
import SmartScramble from '@/components/timer/time-display/timer-scramble/SmartScramble';
import Timer, {useTimerContext} from '@/components/timer/Timer';
import {Button} from '@/components/ui/button';
import {getAverage} from '@/db/solves/stats/solves/average/get-average';
import {cn} from '@/util/cn';
import {useGeneral} from '@/util/hooks/useGeneral';
import {useSettings} from '@/util/hooks/useSettings';
import {layoutCube} from '@/util/scramble/visual/cube';
import {getTimeString} from '@/util/time';
import {ArrowsClockwise, Fire, Trophy} from 'phosphor-react';
import React, {useEffect, useState} from 'react';

interface Props {
	onWarmupTime: (time: number) => void;
}

export default function WarmupTimer({onWarmupTime}: Props) {
	const [scramble, setScramble] = useState('');
	const [shuffle, setShuffle] = useState(0);
	const [failed, setFailed] = useState(false);

	useEffect(() => {
		let cancelled = false;
		setFailed(false);
		setScramble('');
		getNewScramble('333').then(
			(next) => {
				if (!cancelled) setScramble(next);
			},
			() => {
				if (!cancelled) setFailed(true);
			},
		);
		return () => {
			cancelled = true;
		};
	}, [shuffle]);

	function refresh() {
		setShuffle((value) => value + 1);
	}

	if (failed) {
		return (
			<Button variant="secondary" onClick={refresh}>
				Retry scramble
			</Button>
		);
	}

	return (
		<Timer
			compact
			inDialog
			focusMode={false}
			ignorePbEvents
			eventType="333"
			scramble={scramble}
			scrambleLocked
			disabled={!scramble}
			solvesFilter={{}}
			onWarmupTime={(time) => {
				onWarmupTime(time);
				refresh();
			}}
			subTimerActions={<TimerHint />}
		>
			<WarmupScramble refresh={refresh} />
		</Timer>
	);
}

function TimerHint() {
	const {timeStartedAt, canStart, spaceTimerStarted, inInspection} = useTimerContext();
	const mobile = useGeneral('mobile_mode');
	const timerType = useSettings('timer_type');
	const inspection = useSettings('inspection');
	if (timerType !== 'keyboard') return null;

	let hint: React.ReactNode;
	if (timeStartedAt) hint = mobile ? 'Tap to stop' : 'Press any key to stop';
	else if (canStart) hint = 'Release to start';
	else if (spaceTimerStarted) hint = 'Keep holding…';
	else if (inspection && !inInspection)
		hint = mobile ? 'Tap to inspect' : 'Press Space to inspect';
	else if (mobile) hint = 'Hold the timer and release to start';
	else
		hint = (
			<>
				Hold{' '}
				<kbd className="border-text/20 bg-text/5 rounded border border-b-2 px-2 py-0.5 font-sans text-xs">
					Space
				</kbd>{' '}
				to start
			</>
		);

	return <div className="text-text/65 h-6 text-sm">{hint}</div>;
}

function WarmupScramble({refresh}: {refresh: () => void}) {
	const {
		scramble,
		timeStartedAt,
		inInspection,
		spaceTimerStarted,
		disabled,
		smartCubeNeedsSolve,
	} = useTimerContext();
	const smart = useSettings('timer_type') === 'smart';
	return (
		<div className={cn('mb-4 transition-opacity', {'opacity-20': !!timeStartedAt})}>
			<div className="mb-2 flex items-center justify-between">
				<h3 className="flex items-center gap-1.5 text-sm font-semibold">
					<Fire aria-hidden weight="fill" className="size-4 text-orange-400" />
					3×3 warm-up
				</h3>
				<Button
					variant="ghost"
					size="icon-sm"
					aria-label="New scramble"
					title="New scramble"
					disabled={disabled || !!timeStartedAt || inInspection || !!spaceTimerStarted}
					onClick={refresh}
				>
					<ArrowsClockwise weight="bold" />
				</Button>
			</div>
			<div className="flex min-h-20 items-center gap-4 sm:gap-6">
				{scramble && !smartCubeNeedsSolve && (
					<ScrambledCube key={scramble} scramble={scramble} />
				)}
				<div
					aria-label="Scramble"
					className="flex flex-1 flex-wrap gap-x-2 font-mono text-[15px] leading-relaxed font-medium sm:text-lg"
				>
					{smartCubeNeedsSolve ? (
						'Solve cube to show scramble'
					) : smart ? (
						<SmartScramble />
					) : (
						scramble || 'Scrambling…'
					)}
				</div>
			</div>
		</div>
	);
}

const ScrambledCube = React.memo(function ScrambledCube({scramble}: {scramble: string}) {
	const faces = layoutCube(scramble, 3);
	if (!faces?.U || !faces.R) return null;

	function face(stickers: string[], transform: string) {
		return (
			<g transform={transform}>
				<rect width="30" height="30" fill="#15161b" rx="1.5" />
				{stickers.map((color, index) => (
					<rect
						key={index}
						x={(index % 3) * 10 + 0.7}
						y={Math.floor(index / 3) * 10 + 0.7}
						width="8.6"
						height="8.6"
						rx="1.2"
						fill={COLOR_MAP[color]}
					/>
				))}
			</g>
		);
	}

	return (
		<svg
			aria-hidden
			viewBox="-1 -1 62 68"
			className="motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:spin-in-[-12deg] size-16 shrink-0 drop-shadow-lg sm:size-20"
		>
			{face(faces.U, 'matrix(1 .55 -1 .55 30 0)')}
			{face(faces.F, 'matrix(1 .55 0 1.1 0 16.5)')}
			{face(faces.R, 'matrix(1 -.55 0 1.1 30 33)')}
		</svg>
	);
});

export function WarmupStats({times}: {times: number[]}) {
	const valid = times.filter((time) => time >= 0);
	const best = valid.length ? Math.min(...valid) : null;
	const average = times.length >= 5 ? getAverage(times.slice(-5)) : null;
	const newBest =
		valid.length > 1 &&
		times.at(-1) === best &&
		best !== null &&
		best < Math.min(...valid.slice(0, -1));

	return (
		<dl className="border-text/10 divide-text/10 mt-5 grid grid-cols-3 divide-x border-t pt-4 text-center">
			{[
				['Solves', times.length],
				['Best', getTimeString(best)],
				['Ao5', getTimeString(average)],
			].map(([label, value]) => (
				<div key={label}>
					<dt className="text-text/60 mb-1 flex items-center justify-center gap-1 text-xs font-medium">
						{label === 'Best' && (
							<Trophy aria-hidden weight="fill" className="text-amber-400" />
						)}
						{label === 'Best' && newBest ? 'New best!' : label}
					</dt>
					<dd
						className={cn('font-mono text-base font-medium', {
							'text-success motion-safe:animate-in motion-safe:zoom-in':
								label === 'Best' && newBest,
						})}
					>
						{label === 'Ao5' && average === null ? (
							<span
								className="flex h-6 items-center justify-center gap-1"
								aria-label={`${times.length} of 5 solves`}
								title="Finish five warm-ups for an average"
							>
								{[
									'bg-blue-400',
									'bg-red-400',
									'bg-amber-400',
									'bg-green-400',
									'bg-orange-400',
								].map((color, index) => (
									<span
										key={color}
										className={cn(
											'size-2 rounded-[2px]',
											index < times.length ? color : 'bg-text/15',
										)}
									/>
								))}
							</span>
						) : (
							value
						)}
					</dd>
				</div>
			))}
		</dl>
	);
}
