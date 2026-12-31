import {Button} from '@/components/ui/button';
import {NativeSelect} from '@/components/ui/native-select';
import {cn} from '@/util/cn';
import {getTimeString} from '@/util/time';
import {
	ArrowsIn,
	ArrowsOut,
	CaretLeft,
	CaretRight,
	Pause,
	Play,
	Repeat,
	SkipBack,
	SkipForward,
} from 'phosphor-react';
import React from 'react';
import {Replay, START} from '../replay/replay';
import {usePlayback} from '../replay/usePlayback';
import {Step, Timeline} from './timeline';

interface Controls {
	player: ReturnType<typeof usePlayback>;
	replay: Replay;
	active?: Step;
	expanded: boolean;
	setExpanded: (value: boolean) => void;
}

export function PlaybackControls({player, replay, active, expanded, setExpanded}: Controls) {
	const {
		playing,
		elapsed,
		speed,
		changeSpeed,
		current,
		finished,
		next,
		step,
		togglePlay,
		loop,
		toggleLoop,
	} = player;
	const start = active?.start || START.time;
	const end = active?.end ?? replay.duration;
	return (
		<div className="@container/controls">
			<div className="border-tmo-background/10 grid grid-cols-2 items-center gap-y-2 border-b pb-2 @min-[580px]/controls:min-h-[55px] @min-[580px]/controls:grid-cols-[1fr_auto_1fr]">
				<div className="flex items-center gap-1 font-mono text-[13px] @min-[680px]/controls:gap-3">
					<span className="font-mono">
						{getTimeString(elapsed / 1000, 2)}{' '}
						<span className="font-mono opacity-70">
							/ {getTimeString(replay.duration / 1000, 2)}
						</span>
					</span>
					<div className="w-[74px]">
						<NativeSelect
							aria-label="Playback speed"
							className="h-7 border-0 bg-transparent px-1 py-0 text-[13px] shadow-none"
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
				<div className="order-first col-span-full flex items-center justify-center gap-1 @min-[580px]/controls:order-none @min-[580px]/controls:col-auto">
					<Button
						aria-label="Restart"
						variant="ghost"
						size="icon-sm"
						disabled={!current}
						onClick={() => step(0)}
					>
						<SkipBack />
					</Button>
					<Button
						aria-label="Previous turn"
						variant="ghost"
						size="icon-sm"
						disabled={!current}
						onClick={() => step(current - 1)}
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
						onClick={() => step(next)}
					>
						<CaretRight weight="bold" />
					</Button>
					<Button
						aria-label="Go to end"
						variant="ghost"
						size="icon-sm"
						disabled={finished}
						onClick={() => step(replay.turns.length)}
					>
						<SkipForward />
					</Button>
				</div>
				<div className="flex items-center justify-end gap-1">
					<Button
						size="sm"
						variant="ghost"
						aria-pressed={!!loop}
						disabled={end <= start}
						className="aria-pressed:text-background bg-(--speed)/15 text-[13px] text-(--speed) hover:bg-(--speed)/25 aria-pressed:bg-(--speed)"
						onClick={() => toggleLoop(start, end)}
					>
						<Repeat />
						{loop ? 'Stop loop' : 'Loop ' + (active?.name ?? 'solve')}
					</Button>
					<Button
						size="icon-sm"
						variant="ghost"
						aria-label={expanded ? 'Collapse replay' : 'Expand replay'}
						onClick={() => setExpanded(!expanded)}
					>
						{expanded ? <ArrowsIn /> : <ArrowsOut />}
					</Button>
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
		<div className="flex h-[92px] flex-col items-center justify-center gap-2">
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
