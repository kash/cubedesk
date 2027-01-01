import {Button} from '@/components/ui/button';
import {NativeSelect} from '@/components/ui/native-select';
import {cn} from '@/util/cn';
import {getTimeString} from '@/util/time';
import {CaretLeft, CaretRight, Pause, Play, SkipBack, SkipForward} from 'phosphor-react';
import React from 'react';
import {Replay} from '../replay/replay';
import {usePlayback} from '../replay/usePlayback';
import {Step, Timeline} from './timeline';

interface Controls {
	player: ReturnType<typeof usePlayback>;
	replay: Replay;
	previousStage?: Step;
	nextStage?: Step;
	onStep: (direction: number) => void;
}

export function PlaybackControls({player, replay, previousStage, nextStage, onStep}: Controls) {
	const {playing, elapsed, speed, changeSpeed, current, finished, seek, togglePlay} = player;
	const hasStages = !!(previousStage || nextStage);
	return (
		<div className="@container/controls">
			<div className="border-tmo-background/10 grid grid-cols-2 items-center gap-y-2 border-b pb-2 @min-[580px]/controls:min-h-[calc(55px-var(--trim))] @min-[580px]/controls:grid-cols-[1fr_auto_1fr]">
				<div className="flex items-center text-[13px]">
					<span className="font-mono">
						{getTimeString(elapsed / 1000, 2)}{' '}
						<span className="font-mono opacity-70">
							/ {getTimeString(replay.duration / 1000, 2)}
						</span>
					</span>
				</div>
				<div className="order-first col-span-full flex items-center justify-center gap-1 @min-[580px]/controls:order-none @min-[580px]/controls:col-auto">
					{hasStages && (
						<Button
							aria-label="Previous stage"
							title={previousStage?.name}
							variant="ghost"
							size="icon-sm"
							disabled={!previousStage}
							onClick={() => previousStage && seek(previousStage.start)}
						>
							<SkipBack />
						</Button>
					)}
					<Button
						aria-label="Previous turn"
						variant="ghost"
						size="icon-sm"
						disabled={!current}
						onClick={() => onStep(-1)}
					>
						<CaretLeft weight="bold" />
					</Button>
					<Button
						aria-label={playing ? 'Pause' : 'Play'}
						onClick={togglePlay}
						size="icon"
						className="bg-text text-tmo-text hover:bg-text/90 rounded-full"
					>
						{playing ? <Pause weight="fill" /> : <Play weight="fill" />}
					</Button>
					<Button
						aria-label="Next turn"
						variant="ghost"
						size="icon-sm"
						disabled={finished}
						onClick={() => onStep(1)}
					>
						<CaretRight weight="bold" />
					</Button>
					{hasStages && (
						<Button
							aria-label="Next stage"
							title={nextStage?.name}
							variant="ghost"
							size="icon-sm"
							disabled={!nextStage}
							onClick={() => nextStage && seek(nextStage.start)}
						>
							<SkipForward />
						</Button>
					)}
				</div>
				<div className="w-[76px] justify-self-end">
					<NativeSelect
						aria-label="Playback speed"
						className="h-7 border-0 bg-transparent py-0 pr-8 pl-1 text-right text-[13px] shadow-none [text-align-last:right]"
						value={speed}
						onChange={(e) => changeSpeed(Number(e.target.value))}
					>
						{[0.25, 0.5, 0.75, 1, 1.5, 2].map((v) => (
							<option key={v} value={v}>
								{v}×
							</option>
						))}
					</NativeSelect>
				</div>
			</div>
		</div>
	);
}

export function MoveTicker({
	player,
	active,
	timeline,
}: {
	player: Controls['player'];
	active?: Step;
	timeline: Timeline;
}) {
	const {elapsed, step} = player;
	const {moves, turnEnds} = timeline;
	const current = player.current ? turnEnds.findIndex((end) => end >= player.current) + 1 : 0;
	const pause = timeline.pauses.find((p) => p.start <= elapsed && p.end > elapsed);
	const start = Math.max(0, Math.min(current - 4, moves.length - 8));
	return (
		<div className="flex h-[calc(92px-2*var(--trim))] flex-col items-center justify-center gap-2">
			<div className="flex w-full items-center justify-center font-mono text-sm">
				{moves.slice(start, start + 8).map((turn, j) => {
					const i = start + j;
					return (
						<React.Fragment key={i}>
							{pause &&
								pause.index >= (turnEnds[i - 1] ?? 0) &&
								pause.index < turnEnds[i] && (
									<span className="flex shrink-0 items-center gap-1 rounded-md bg-(--pause)/15 px-1.5 py-1 text-[13px] text-(--pause)">
										<Pause weight="fill" />
										{(pause.length / 1000).toFixed(2)}s
									</span>
								)}
							<button
								type="button"
								title={'Turn ' + (i + 1)}
								aria-current={i + 1 === current ? 'step' : undefined}
								onClick={() => step(turnEnds[i])}
								className={cn(
									'text-text hover:bg-tmo-background/10 h-8 max-w-8 min-w-0 flex-1 rounded font-mono',
									{
										'font-semibold text-(--speed)': current === i,
										'font-semibold': i === current - 1,
										'opacity-60': i < current - 1 || i > current,
									},
								)}
							>
								{turn}
							</button>
						</React.Fragment>
					);
				})}
			</div>
			<span className="text-[13px] opacity-70">
				Move {current} of {moves.length}
				{active &&
					'  ·  ' +
						(pause && pause.start === active.start ? 'Before ' : '') +
						active.name}
			</span>
		</div>
	);
}
