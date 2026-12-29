import {positionAt, Replay, START} from '@/components/solve-info/replay/replay';
import ReplayCube from '@/components/solve-info/replay/ReplayCube';
import {Button} from '@/components/ui/button';
import {NativeSelect} from '@/components/ui/native-select';
import {Slider} from '@/components/ui/slider';
import {cn} from '@/util/cn';
import {getTimeString} from '@/util/time';
import {ArrowCounterClockwise, Pause, Play, SkipBack, SkipForward} from 'phosphor-react';
import React, {memo, useCallback, useEffect, useRef, useState} from 'react';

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
	turns,
	current,
	onStep,
}: {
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
			{turns.map(({turn, completedAt}, i) => (
				<button
					key={i}
					type="button"
					title={getTimeString(completedAt / 1000, 3)}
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
					onClick={() => onStep(i + 1)}
				>
					{turn}
				</button>
			))}
		</div>
	);
});

export default function SolveReplay({replay}: {replay: Replay}) {
	const {turns, duration} = replay;
	const [position, setPosition] = useState(START);
	const [playingFrom, setPlayingFrom] = useState<number | null>(null);
	const [speed, setSpeed] = useState(1);
	const playing = playingFrom !== null;
	const current = Math.ceil(position.cursor);
	const next = Math.floor(position.cursor) + 1;
	const finished = position.cursor === turns.length;
	const elapsed = Math.max(0, position.time);

	useEffect(() => {
		if (playingFrom === null) return;
		const from = playingFrom;
		const start = performance.now();
		let frame = requestAnimationFrame(tick);

		function tick(now: number) {
			const time = Math.min(duration, from + Math.max(0, now - start) * speed);
			setPosition(positionAt(turns, time));
			if (time === duration) setPlayingFrom(null);
			else frame = requestAnimationFrame(tick);
		}

		return () => cancelAnimationFrame(frame);
	}, [playingFrom, speed, duration, turns]);

	const step = useCallback(
		(index: number) => {
			setPlayingFrom(null);
			setPosition(index === 0 ? START : {time: turns[index - 1].completedAt, cursor: index});
		},
		[turns],
	);

	function seek(value: number) {
		if (!duration || value === 0) return step(value);
		setPlayingFrom(null);
		setPosition(positionAt(turns, value));
	}

	function togglePlay() {
		if (playing) {
			setPlayingFrom(null);
		} else {
			if (finished) setPosition(START);
			setPlayingFrom(finished ? START.time : position.time);
		}
	}

	return (
		<div className="text-text @container w-full" role="group" aria-label="Solve replay">
			<div className="grid items-center gap-5 @2xl:grid-cols-[16rem_1fr] @2xl:gap-10">
				<ReplayCube replay={replay} cursor={position.cursor} />
				<div className="flex min-w-0 flex-col gap-4">
					<div>
						<div className="flex items-baseline justify-between text-sm font-medium tabular-nums">
							<span>
								Turn {current} of {turns.length}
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
										if (event.key === 'ArrowLeft' && current) step(current - 1);
										if (event.key === 'ArrowRight' && !finished) step(next);
									}
								}}
								onPointerDown={() => setPlayingFrom(null)}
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
									onClick={() => step(current - 1)}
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
									onClick={() => step(next)}
								>
									<SkipForward weight="fill" />
								</Button>
							</div>
							<div className="w-20 justify-self-end">
								<NativeSelect
									aria-label="Playback speed"
									className="h-8 pr-7 pl-2 text-sm"
									value={speed}
									onChange={(event) => {
										if (playing) setPlayingFrom(position.time);
										setSpeed(Number(event.target.value));
									}}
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
					<MoveList turns={turns} current={current} onStep={step} />
				</div>
			</div>
		</div>
	);
}
