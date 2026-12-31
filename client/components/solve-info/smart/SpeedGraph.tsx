import {SMART_PAUSE_MS} from '@/shared/smart_turns';
import {cn} from '@/util/cn';
import {getTimeString} from '@/util/time';
import {Info, Pause} from 'phosphor-react';
import React, {memo, useId, useMemo} from 'react';
import {speedCurve, Step, Timeline} from './timeline';

interface Props {
	timeline: Timeline;
	steps: Step[];
	elapsed: number;
	active?: Step;
	onSeek: (ms: number) => void;
	onStep: (direction: number) => void;
}

const Plot = memo(function Plot({timeline, active}: Pick<Props, 'timeline' | 'active'>) {
	const id = useId();
	const {path, scale} = useMemo(() => speedCurve(timeline), [timeline]);
	const {duration, pauses, stamps, tps} = timeline;
	const x = (v: number) => (800 * v) / duration;
	const avg = 128 * (1 - tps / scale);

	return (
		<>
			<svg
				aria-hidden
				viewBox="0 0 800 145"
				preserveAspectRatio="none"
				className="absolute inset-0 h-full w-full overflow-visible"
			>
				<defs>
					<linearGradient id={id} x2="0" y2="1">
						<stop stopColor="var(--speed)" stopOpacity=".35" />
						<stop offset="1" stopColor="var(--speed)" stopOpacity=".015" />
					</linearGradient>
					<pattern
						id={id + '-pause'}
						patternUnits="userSpaceOnUse"
						width="6"
						height="6"
						patternTransform="skewX(-17)"
					>
						<rect width="6" height="6" fill="var(--pause)" opacity=".13" />
						<path d="M0 0V6" stroke="var(--pause)" strokeWidth="2" opacity=".24" />
					</pattern>
				</defs>
				{[0, 32, 64, 96, 128].map((y) => (
					<path key={y} d={'M0 ' + y + 'h800'} stroke="currentColor" opacity=".12" />
				))}
				{active && (
					<rect
						x={x(active.start)}
						width={x(active.end - active.start)}
						height="128"
						fill="var(--speed)"
						opacity=".07"
					/>
				)}
				{pauses.map((p) => (
					<rect
						key={p.index}
						x={x(p.start)}
						width={x(p.length)}
						height="128"
						fill={'url(#' + id + '-pause)'}
					/>
				))}
				<path
					d={'M0 ' + avg + 'h800'}
					stroke="currentColor"
					opacity=".45"
					strokeDasharray="5 5"
				/>
				<path d={path + 'L800 128H0Z'} fill={'url(#' + id + ')'} />
				<path
					d={path}
					stroke="var(--speed)"
					strokeWidth="2.25"
					strokeLinejoin="round"
					vectorEffect="non-scaling-stroke"
					fill="none"
				/>
				<path
					d={stamps.map((t) => 'M' + x(t).toFixed(1) + ' 134v7').join('')}
					stroke="currentColor"
					opacity=".48"
					strokeWidth="1.65"
				/>
			</svg>
			{[4, 3, 2, 1, 0].map((t) => (
				<span
					key={t}
					className="absolute -left-6 -translate-y-1/2 font-mono text-xs opacity-65"
					style={{top: (((4 - t) * 32) / 145) * 100 + '%'}}
				>
					{(scale * t) / 4}
				</span>
			))}
		</>
	);
});

export default function SpeedGraph({timeline, steps, elapsed, active, onSeek, onStep}: Props) {
	const {duration, pauses, tps} = timeline;
	const pct = (v: number) => (100 * v) / duration + '%';
	const label =
		pauses.find((p) => elapsed >= p.start && elapsed < p.end) ??
		pauses.reduce<Timeline['pauses'][number] | undefined>(
			(longest, p) => (!longest || p.length > longest.length ? p : longest),
			undefined,
		);
	const tick =
		[0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300].find((n) => duration <= n * 8000) ??
		Math.ceil(duration / 8000);
	const caption =
		'Turning speed in turns per second. Stripes show gaps of at least ' +
		SMART_PAUSE_MS / 1000 +
		' seconds between turns.';
	return (
		<section aria-label="Turning speed" className="@container/chart select-none">
			<div className="flex min-h-[calc(53px-var(--trim))] items-center gap-2 text-[13px]">
				<h3 className="text-[19px] font-semibold tracking-tight">Turning speed</h3>
				<span title={caption} aria-label={caption}>
					<Info size={16} className="opacity-60" />
				</span>
				<div className="ml-auto flex items-center gap-3 text-xs @lg/chart:text-[13px]">
					<span className="hidden items-center gap-1.5 @lg/chart:flex">
						<span className="w-4 border-t-2 border-(--speed)" />
						TPS
					</span>
					<span className="flex items-center gap-1.5">
						<span className="w-4 border-t border-dashed opacity-70" />
						{tps.toFixed(2)} avg.
					</span>
					<span className="hidden items-center gap-1.5 @sm/chart:flex">
						<span className="h-3 w-4 rounded-xs bg-(--pause)/25 [background-image:repeating-linear-gradient(110deg,transparent_0_4px,var(--pause)_4px_5px)]" />
						Pauses
					</span>
				</div>
			</div>
			<div className="relative mr-3 ml-6 pt-9 pb-7">
				<div className="relative h-[calc(145px-4*var(--trim))]">
					<Plot timeline={timeline} active={active} />
					{steps.map((s) => {
						if (s.start === s.end) return null;
						const selected = s === active;
						const ratio = (s.end - s.start) / duration;
						return (
							<button
								key={s.step_name}
								type="button"
								onClick={() => onSeek(s.start)}
								aria-label={'Jump to ' + s.name}
								title={s.name + ' · ' + ((s.end - s.start) / 1000).toFixed(2) + 's'}
								className={cn(
									'text-text/90 hover:bg-tmo-background/10 absolute -top-9 flex h-8 items-center justify-center overflow-hidden border-b-[3px] text-[13px] font-medium whitespace-nowrap',
									{
										'border-(--speed) text-(--speed)': selected,
										'border-(--speed)/60': !selected && s.slot,
										'border-violet-400/70':
											!selected && s.step_name === 'cross',
										'border-yellow-400/65': !selected && s.step_name === 'oll',
										'border-emerald-400/65': !selected && s.step_name === 'pll',
									},
								)}
								style={{
									left: pct(s.start),
									width: 'calc(' + pct(s.end - s.start) + ' - 2px)',
								}}
							>
								<span
									className={cn({
										hidden: ratio < 0.05,
										'hidden @lg/chart:inline':
											ratio >= 0.05 && ratio < 0.125 && !s.slot,
									})}
								>
									{s.slot ? (
										<>
											<span className="hidden @lg/chart:inline">
												{s.name}
											</span>
											<span className="@lg/chart:hidden">
												{s.name.slice(-1)}
											</span>
										</>
									) : (
										s.name
									)}
								</span>
							</button>
						);
					})}
					{steps
						.filter((s) => s.start && s.start < s.end)
						.map((s) => (
							<div
								key={s.step_name}
								style={{left: pct(s.start)}}
								className="absolute top-0 h-[88.28%] border-l border-dashed opacity-15"
							/>
						))}
					{Array.from({length: Math.ceil(duration / 1000 / tick)}, (_, i) => {
						const t = Math.round(i * tick * 1000);
						if (Math.abs(t - elapsed) < duration * 0.06) return null;
						return (
							<span
								key={t}
								style={{left: pct(t)}}
								className={cn(
									'absolute top-full -translate-x-1/2 pt-1 font-mono text-xs opacity-65',
									{'hidden @lg/chart:block': i % 2 !== 0},
								)}
							>
								{t / 1000}s
							</span>
						);
					})}
					<div
						style={{left: pct(elapsed)}}
						className="absolute -top-1 bottom-0 w-0.5 -translate-x-1/2 bg-current"
					>
						<div className="absolute -top-1 left-1/2 size-2 -translate-x-1/2 rounded-xs bg-current" />
						<div className="bg-background absolute bottom-[11.72%] left-1/2 size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full border-2" />
					</div>
					<span
						style={{left: 'clamp(4px,' + pct(elapsed) + ',100% - 16px)'}}
						className="bg-text text-tmo-text absolute top-full -translate-x-1/2 rounded px-1.5 py-0.5 font-mono text-xs font-semibold"
					>
						{getTimeString(elapsed / 1000, 2)}s
					</span>
					{label && (
						<span
							className="absolute top-4 flex -translate-x-1/2 items-center gap-1 rounded-md border border-(--pause)/50 bg-(--panel) px-2 py-1 text-[13px] font-medium text-(--pause)"
							style={{
								left:
									'clamp(30px,' +
									pct(label.start + label.length / 2) +
									',100% - 30px)',
							}}
						>
							<Pause weight="fill" />
							{(label.length / 1000).toFixed(2)}s
						</span>
					)}
					<input
						type="range"
						min={0}
						max={duration}
						value={Math.round(elapsed)}
						aria-label="Replay position"
						aria-valuetext={getTimeString(elapsed / 1000, 2) + ' seconds'}
						className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0 focus-visible:opacity-15"
						onChange={(e) => onSeek(e.currentTarget.valueAsNumber)}
						onKeyDown={(e) => {
							if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
								e.preventDefault();
								onStep(e.key === 'ArrowRight' ? 1 : -1);
							}
						}}
					/>
				</div>
			</div>
		</section>
	);
}
