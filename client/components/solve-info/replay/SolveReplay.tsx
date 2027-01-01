import {Replay} from '@/components/solve-info/replay/replay';
import ReplayCube from '@/components/solve-info/replay/ReplayCube';
import {Button} from '@/components/ui/button';
import {NativeSelect} from '@/components/ui/native-select';
import {Slider} from '@/components/ui/slider';
import {SolverMove} from '@/types/solve';
import {cn} from '@/util/cn';
import {getTimeString} from '@/util/time';
import {ArrowCounterClockwise, Pause, Play, SkipBack, SkipForward} from 'phosphor-react';
import React, {memo, useEffect, useMemo, useRef} from 'react';
import {usePlayback} from './usePlayback';

const TurnMarkers = memo(function TurnMarkers({replay}: {replay: Replay}) {
	if (!replay.duration) return null;
	return (
		<div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1.5">
			{replay.turns.map(({completedAt}, i) => (
				<span
					key={i}
					className="bg-text/40 absolute h-full w-px"
					style={{left: `${(completedAt / replay.duration) * 100}%`}}
				/>
			))}
		</div>
	);
});

const MoveList = memo(function MoveList({
	moves,
	turns,
	current,
	onStep,
}: {
	moves: SolverMove[];
	turns: Replay['turns'];
	current: number;
	onStep: (index: number) => void;
}) {
	const list = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const container = list.current;
		if (!container) return;
		const item = container.children[Math.max(0, current - 1)];
		if (!(item instanceof HTMLElement)) return;
		if (item.offsetTop < container.scrollTop) container.scrollTop = item.offsetTop;
		const bottom = item.offsetTop + item.offsetHeight;
		if (bottom > container.scrollTop + container.clientHeight) {
			container.scrollTop = bottom - container.clientHeight;
		}
	}, [current]);

	return (
		<div
			ref={list}
			className="bg-button/50 relative grid max-h-[120px] grid-cols-[repeat(auto-fill,minmax(2rem,1fr))] gap-1 overflow-y-auto rounded-lg p-2"
		>
			{moves.map(({turn, end}, i) => (
				<button
					key={i}
					type="button"
					title={getTimeString(turns[end - 1].completedAt / 1000, 3)}
					aria-label={`Turn ${i + 1}: ${turn}`}
					aria-current={current === i + 1 ? 'step' : undefined}
					className={cn(
						'text-text focus-visible:ring-primary/60 h-8 rounded-md font-mono text-sm font-medium focus-visible:ring-2',
						{
							'bg-primary text-tmo-primary': current === i + 1,
							'hover:bg-tmo-module/10': current !== i + 1,
							'text-text/55': current > i + 1,
						},
					)}
					onClick={() => onStep(end)}
				>
					{turn}
				</button>
			))}
		</div>
	);
});

interface Props {
	replay: Replay;
	solverMoves?: SolverMove[] | null;
	orientation?: string | null;
}

export default function SolveReplay({replay, solverMoves, orientation}: Props) {
	const {turns, duration} = replay;
	const {
		position,
		playing,
		current,
		next,
		finished,
		elapsed,
		step,
		seek,
		togglePlay,
		speed,
		changeSpeed,
		pause,
	} = usePlayback(replay);
	const moves = useMemo(
		() => (solverMoves?.length ? solverMoves : turns.map(({turn}, i) => ({turn, end: i + 1}))),
		[solverMoves, turns],
	);
	const done = moves.findLastIndex(({end}) => end <= current) + 1;

	function move(direction: number) {
		if (direction === 1 && !finished) step(moves.find(({end}) => end >= next)?.end ?? next);
		if (direction === -1 && current) step(moves.findLast(({end}) => end < current)?.end ?? 0);
	}

	return (
		<div className="text-text @container w-full" role="group" aria-label="Solve replay">
			<div className="grid items-center gap-5 @2xl:grid-cols-[16rem_1fr] @2xl:gap-10">
				<ReplayCube
					replay={replay}
					cursor={position.cursor}
					solverMoves={solverMoves}
					orientation={orientation}
				/>
				<div className="flex min-w-0 flex-col gap-4">
					<div>
						<div className="flex items-baseline justify-between text-sm font-medium tabular-nums">
							<span>
								Turn {done} of {moves.length}
							</span>
							<span>
								{getTimeString(elapsed / 1000, 2)}
								<span className="text-text/60">
									{' '}
									/ {getTimeString(duration / 1000, 2)}
								</span>
							</span>
						</div>
						<div className="relative mt-2 mb-1">
							<TurnMarkers replay={replay} />
							<Slider
								aria-label="Replay position"
								className="h-8"
								max={duration || turns.length}
								value={[duration ? Math.round(elapsed) : current]}
								onKeyDown={(event) => {
									if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
										event.preventDefault();
										move(event.key === 'ArrowLeft' ? -1 : 1);
									}
								}}
								onPointerDown={pause}
								onValueChange={([value]) => seek(value)}
							/>
						</div>
						<div className="grid grid-cols-[1fr_auto_1fr] items-center">
							<Button
								className="justify-self-start"
								variant="ghost"
								size="icon"
								title="Restart"
								aria-label="Restart"
								disabled={!current}
								onClick={() => step(0)}
							>
								<ArrowCounterClockwise weight="bold" />
							</Button>
							<div className="flex items-center gap-1">
								<Button
									variant="ghost"
									size="icon"
									title="Previous turn"
									aria-label="Previous turn"
									disabled={!current}
									onClick={() => move(-1)}
								>
									<SkipBack weight="fill" />
								</Button>
								<Button
									className="rounded-full"
									size="icon-lg"
									aria-label={playing ? 'Pause' : 'Play'}
									onClick={togglePlay}
								>
									{playing ? <Pause weight="fill" /> : <Play weight="fill" />}
								</Button>
								<Button
									variant="ghost"
									size="icon"
									title="Next turn"
									aria-label="Next turn"
									disabled={finished}
									onClick={() => move(1)}
								>
									<SkipForward weight="fill" />
								</Button>
							</div>
							<div className="w-20 justify-self-end">
								<NativeSelect
									aria-label="Playback speed"
									className="h-8 pr-7 pl-2 text-sm"
									value={speed}
									onChange={(event) => changeSpeed(Number(event.target.value))}
								>
									{[0.25, 0.5, 0.75, 1, 1.5, 2].map((rate) => (
										<option key={rate} value={rate}>
											{rate}×
										</option>
									))}
								</NativeSelect>
							</div>
						</div>
					</div>
					<MoveList moves={moves} turns={turns} current={done} onStep={step} />
				</div>
			</div>
		</div>
	);
}
