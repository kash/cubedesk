import TimeChart from '@/components/modules/time-chart/TimeChart';
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@/components/ui/select';
import {ToggleGroup, ToggleGroupItem} from '@/components/ui/toggle-group';
import {fetchSolves, FilterSolvesOptions} from '@/db/solves/query';
import {getRunningAverageData, groupRunningAverages} from '@/db/solves/stats/chart';
import {Solve} from '@/types/solve';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {getNumberToDecimalPoints, getTimeString} from '@/util/time';
import {ParentSize} from '@visx/responsive';
import {scaleLinear} from '@visx/scale';
import {LinePath} from '@visx/shape';
import React, {useMemo, useState} from 'react';

const AVERAGE_SIZES = [12, 50, 100];
const DEFAULT_AVERAGE = 50;
const PIXELS_PER_POINT = 7;

function formatAverage(value: number) {
	return getTimeString(getNumberToDecimalPoints(value, 3));
}

export default function SessionAnalytics({filterOptions}: {filterOptions: FilterSolvesOptions}) {
	const revision = useSolveDb();
	const [view, setView] = useState(String(DEFAULT_AVERAGE));
	const [bucketCount, setBucketCount] = useState(6);
	const {solves, averages, times, mean} = useMemo(() => {
		const solves = fetchSolves(filterOptions, {sortBy: 'started_at'});
		const allTimes = solves.map((solve) => solve.time);
		const averages = AVERAGE_SIZES.map((size) => getRunningAverageData(allTimes, size)).filter(
			({bestIndex}) => bestIndex >= 0,
		);
		const times = allTimes.filter((time) => time > 0);
		const mean = times.length ? times.reduce((sum, time) => sum + time, 0) / times.length : 0;
		return {solves, averages, times, mean};
		// The mutable solve database's revision invalidates these queries.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [filterOptions, revision]);

	const hasDistribution = !!filterOptions.session_id && times.length > 1;
	const progress =
		view === 'dates' || view === 'distribution'
			? undefined
			: (averages.find(({size}) => size === Number(view)) ??
				averages.find(({size}) => size === DEFAULT_AVERAGE) ??
				averages[0]);
	const chart = progress
		? String(progress.size)
		: view === 'distribution' && hasDistribution
			? 'distribution'
			: 'dates';

	return (
		<div>
			<div className="mb-5 flex flex-wrap items-center justify-between gap-3">
				{(averages.length > 0 || hasDistribution) && (
					<ToggleGroup
						type="single"
						size="sm"
						value={chart}
						onValueChange={(value) => {
							if (value) setView(value);
						}}
						aria-label="Chart type"
						className="bg-tmo-module/5 [&_button[data-state=off]]:text-text/60 flex-wrap rounded-lg p-1 [&_button]:text-xs"
					>
						{averages.map(({size}) => (
							<ToggleGroupItem key={size} value={String(size)} className="gap-1">
								<span className="@max-lg:sr-only">Running </span>Ao{size}
							</ToggleGroupItem>
						))}
						<ToggleGroupItem value="dates">By date</ToggleGroupItem>
						{hasDistribution && (
							<ToggleGroupItem value="distribution">Distribution</ToggleGroupItem>
						)}
					</ToggleGroup>
				)}
				{progress ? (
					<div className="text-text/60 flex flex-wrap gap-x-5 gap-y-1 text-xs tabular-nums">
						<span className="flex items-center gap-1.5">
							<span className="size-2 rounded-full bg-[#83cbb6]" />
							Current{' '}
							<strong className="text-text">
								{formatAverage(progress.values[progress.values.length - 1])}
							</strong>
						</span>
						<span className="flex items-center gap-1.5">
							<span className="size-2 rounded-full bg-[#f6b75b]" />
							Best{' '}
							<strong className="text-text">
								{formatAverage(progress.values[progress.bestIndex])}
							</strong>
							· #{(progress.bestIndex + progress.size).toLocaleString()}
						</span>
					</div>
				) : chart === 'dates' ? (
					<div className="text-text/60 text-xs">
						Completed solves · Grouped means for longer histories
						{times.length > 0 && (
							<>
								{' '}
								· Mean{' '}
								<strong className="text-text tabular-nums">
									{getTimeString(mean)}
								</strong>
							</>
						)}
					</div>
				) : (
					<Select
						value={String(bucketCount)}
						onValueChange={(value) => setBucketCount(Number(value))}
					>
						<SelectTrigger
							className="h-8 bg-transparent text-xs"
							aria-label="Distribution columns"
						>
							<SelectValue />
						</SelectTrigger>
						<SelectContent align="end">
							{[4, 5, 6, 7, 8, 9, 10].map((count) => (
								<SelectItem key={count} value={String(count)}>
									{count} bins
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				)}
			</div>
			{chart === 'dates' ? (
				<div className="stats-chart">
					<TimeChart filterOptions={filterOptions} />
				</div>
			) : (
				<div className="stats-chart min-w-0 text-[#83cbb6] tabular-nums [&_svg]:block [&_svg]:overflow-visible [&_text]:text-[11px] [&_text:not(.fill-text)]:fill-(--stats-muted)">
					<ParentSize>
						{({width, height}) =>
							progress ? (
								<Trend
									key={progress.size}
									data={progress}
									solves={solves}
									width={width}
									height={height}
								/>
							) : (
								<Distribution
									times={times}
									bucketCount={bucketCount}
									width={width}
									height={height}
								/>
							)
						}
					</ParentSize>
				</div>
			)}
		</div>
	);
}

interface ChartSize {
	width: number;
	height: number;
}

interface TrendProps extends ChartSize {
	data: ReturnType<typeof getRunningAverageData>;
	solves: Solve[];
}

function Trend({data, solves, width, height}: TrendProps) {
	const [hover, setHover] = useState<number | null>(null);
	const {size, values, bestIndex, high} = data;
	const low = values[bestIndex];
	const padding = Math.max(0.05, (high - low) * 0.12);
	const left = high >= 60 ? 60 : 42;
	const right = width - 12;
	const bottom = height - 32;
	const last = values.length - 1;
	const total = solves.length;
	const x = useMemo(
		() => scaleLinear({domain: [size, total], range: [left, right]}),
		[size, total, left, right],
	);
	const y = useMemo(
		() =>
			scaleLinear({
				domain: [Math.max(0, low - padding), high + padding],
				range: [bottom, 10],
				nice: 4,
			}),
		[bottom, high, low, padding],
	);
	const groupSize = Math.max(
		1,
		Math.round((values.length * PIXELS_PER_POINT) / Math.max(1, right - left)),
	);
	const line = useMemo(
		() => (
			<LinePath
				data={groupRunningAverages(data, groupSize)}
				defined={(point) => point.value > 0}
				x={(point) => x(point.index + size)}
				y={(point) => y(point.value)}
				stroke="currentColor"
				strokeWidth={2}
				strokeLinejoin="round"
				strokeLinecap="round"
			/>
		),
		[data, groupSize, size, x, y],
	);

	const ticks = x
		.ticks(Math.min(last, Math.floor((right - left) / 90)))
		.filter((n) => Number.isInteger(n) && x(n) > left + 65 && x(n) < right - 65);
	ticks.unshift(size);
	if (last > 0) ticks.push(total);
	const active = hover !== null && hover <= last ? hover : last;
	const activeX = x(active + size);
	const activeY = values[active] > 0 ? y(values[active]) : bottom;
	const tooltipX = Math.min(right - 60, Math.max(left + 60, activeX));
	const tooltipY = activeY < 58 ? activeY + 12 : activeY - 56;
	const timestamp = solves[active + size - 1].started_at;
	if (right <= left || bottom <= 10) return null;

	return (
		<svg
			width={width}
			height={height}
			role="img"
			aria-label={`Running average of ${size} by solve number${groupSize > 1 ? `, grouped in sets of up to ${groupSize}` : ''}`}
			onPointerMove={(event) => {
				const offset = event.clientX - event.currentTarget.getBoundingClientRect().left;
				setHover(Math.min(last, Math.max(0, Math.round(x.invert(offset)) - size)));
			}}
			onPointerLeave={() => setHover(null)}
			onPointerCancel={() => setHover(null)}
		>
			{y.ticks(4).map((value) => (
				<g key={value}>
					<line
						x1={left}
						x2={right}
						y1={y(value)}
						y2={y(value)}
						stroke="var(--stats-border)"
						strokeDasharray="3 5"
					/>
					<text x={left - 10} y={y(value) + 4} textAnchor="end">
						{getTimeString(value, high - low < 1 ? 2 : 1)}
					</text>
				</g>
			))}
			{line}
			{ticks.map((n) => (
				<text
					key={n}
					x={x(n)}
					y={height - 4}
					textAnchor={
						!last ? 'middle' : n === size ? 'start' : n === total ? 'end' : 'middle'
					}
				>
					{n === size && 'Solve '}#{n.toLocaleString()}
				</text>
			))}
			<circle
				cx={x(bestIndex + size)}
				cy={y(low)}
				r="5"
				fill="#f6b75b"
				className="stroke-module"
				strokeWidth="1.5"
			/>
			{values[last] > 0 && (
				<circle
					cx={x(total)}
					cy={y(values[last])}
					r={bestIndex === last ? 7 : 4}
					fill={bestIndex === last ? 'none' : 'currentColor'}
					stroke="currentColor"
					strokeWidth="2"
				/>
			)}
			{hover !== null && (
				<g>
					<line
						x1={activeX}
						x2={activeX}
						y1={0}
						y2={bottom}
						stroke="currentColor"
						strokeOpacity=".4"
						strokeDasharray="3 4"
					/>
					{values[active] > 0 && (
						<circle cx={activeX} cy={activeY} r="4" fill="currentColor" />
					)}
					<g transform={`translate(${tooltipX},${tooltipY})`}>
						<rect
							x="-60"
							width="120"
							height="44"
							rx="7"
							className="fill-module stroke-text/20"
						/>
						<text y="17" textAnchor="middle" className="fill-text font-semibold">
							#{(active + size).toLocaleString()} · {formatAverage(values[active])}
						</text>
						<text y="33" textAnchor="middle">
							{timestamp ? new Date(timestamp).toLocaleDateString() : null}
						</text>
					</g>
				</g>
			)}
		</svg>
	);
}

function Distribution({
	times,
	bucketCount,
	width,
	height,
}: ChartSize & {times: number[]; bucketCount: number}) {
	const buckets = useMemo(() => {
		const low = times.reduce((min, time) => Math.min(min, time), Infinity);
		const high = times.reduce((max, time) => Math.max(max, time), 0);
		const start = Math.floor(low);
		const end = Math.max(start + 1, Math.ceil(high));
		const interval = (end - start) / bucketCount;
		const buckets = Array.from({length: bucketCount}, (_, index) => ({
			low: start + index * interval,
			high: start + (index + 1) * interval,
			count: 0,
		}));
		for (const time of times) {
			buckets[Math.min(bucketCount - 1, Math.floor((time - start) / interval))].count++;
		}
		return buckets;
	}, [times, bucketCount]);
	const max = Math.max(1, ...buckets.map((bucket) => bucket.count));
	const slot = width / buckets.length;
	const bottom = height - 30;
	const tickEvery = Math.max(1, Math.ceil(85 / slot));
	if (!slot || bottom <= 20) return null;

	return (
		<svg
			width={width}
			height={height}
			role="img"
			aria-label="Time distribution of completed solves"
		>
			<line x2={width} y1={bottom} y2={bottom} stroke="var(--stats-border)" />
			{buckets.map((bucket, index) => {
				const barHeight = (bucket.count / max) * (bottom - 20);
				const middle = (index + 0.5) * slot;
				const label = `${getTimeString(bucket.low, 1)}–${getTimeString(bucket.high, 1)}`;
				return (
					<g key={index}>
						<rect
							x={(index + 0.14) * slot}
							y={bottom - barHeight}
							width={slot * 0.72}
							height={barHeight}
							rx={4}
							fill="currentColor"
							className="opacity-80 hover:opacity-100"
						>
							<title>
								{getTimeString(bucket.low, 2)}–{getTimeString(bucket.high, 2)}:{' '}
								{bucket.count} solves
							</title>
						</rect>
						{bucket.count > 0 && (
							<text x={middle} y={bottom - 9 - barHeight} textAnchor="middle">
								{bucket.count.toLocaleString()}
							</text>
						)}
						{index % tickEvery === 0 && (
							<text
								x={Math.min(width - 35, Math.max(35, middle))}
								y={height - 3}
								textAnchor="middle"
							>
								{label}
							</text>
						)}
					</g>
				);
			})}
		</svg>
	);
}
