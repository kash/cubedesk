import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@/components/ui/select';
import {ToggleGroup, ToggleGroupItem} from '@/components/ui/toggle-group';
import {fetchSolves, FilterSolvesOptions} from '@/db/solves/query';
import {getChartData} from '@/db/solves/stats/chart';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {getTimeString} from '@/util/time';
import {ParentSize} from '@visx/responsive';
import {scaleLinear} from '@visx/scale';
import {ChartBar, ChartLine} from 'phosphor-react';
import React, {useId, useMemo, useState} from 'react';

export default function SessionAnalytics({filterOptions}: {filterOptions: FilterSolvesOptions}) {
	const revision = useSolveDb();
	const [chart, setChart] = useState('times');
	const [bucketCount, setBucketCount] = useState(6);
	const {progress, buckets, mean, grouped} = useMemo(() => {
		const progress = getChartData(filterOptions);
		const solves = fetchSolves({...filterOptions, dnf: false, time: {$gt: 0}});
		const times = solves.map((solve) => solve.time);
		const low = times.reduce((min, time) => Math.min(min, time), Infinity);
		const high = times.reduce((max, time) => Math.max(max, time), 0);
		const start = Math.floor(low);
		const end = Math.max(start + 1, Math.ceil(high));
		const interval = (end - start) / bucketCount;
		const buckets = times.length
			? Array.from({length: bucketCount}, (_, index) => ({
					low: start + index * interval,
					high: start + (index + 1) * interval,
					count: 0,
				}))
			: [];
		for (const time of times) {
			buckets[Math.min(bucketCount - 1, Math.floor((time - start) / interval))].count++;
		}
		const mean = times.length ? times.reduce((sum, time) => sum + time, 0) / times.length : 0;
		return {progress, buckets, mean, grouped: times.length > progress.length};
		// The mutable solve database's revision invalidates these queries.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [filterOptions, bucketCount, revision]);

	if (progress.length < 2) return null;

	return (
		<section className="@container/detail" aria-label="Session charts">
			<div className="mb-5 flex flex-wrap items-center justify-between gap-3">
				<ToggleGroup
					type="single"
					size="sm"
					value={chart}
					onValueChange={(value) => {
						if (value) setChart(value);
					}}
					aria-label="Chart type"
					className="bg-tmo-module/5 rounded-lg p-1"
				>
					<ToggleGroupItem
						className="data-[state=off]:text-text/60 gap-1.5 text-xs @md/detail:text-sm"
						value="times"
					>
						<ChartLine /> Solve times
					</ToggleGroupItem>
					<ToggleGroupItem
						className="data-[state=off]:text-text/60 gap-1.5 text-xs @md/detail:text-sm"
						value="distribution"
					>
						<ChartBar /> Distribution
					</ToggleGroupItem>
				</ToggleGroup>
				{chart === 'times' ? (
					<div className="text-text/60 text-xs">
						{grouped && <span>Grouped averages · </span>}
						Mean{' '}
						<strong className="text-text ml-1 font-medium tabular-nums">
							{getTimeString(mean)}
						</strong>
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
			<div className="stats-chart min-w-0 text-[#83cbb6] tabular-nums [&_svg]:block [&_svg]:overflow-visible [&_text]:text-[11px] [&_text:not(.fill-text)]:fill-(--stats-muted)">
				<ParentSize>
					{({width, height}) =>
						chart === 'times' ? (
							<Trend data={progress} width={width} height={height} />
						) : (
							<Distribution buckets={buckets} width={width} height={height} />
						)
					}
				</ParentSize>
			</div>
		</section>
	);
}

interface ChartSize {
	width: number;
	height: number;
}

function Trend({data, width, height}: ChartSize & {data: ReturnType<typeof getChartData>}) {
	const gradient = useId();
	const [hover, setHover] = useState<number | null>(null);
	const low = Math.min(...data.map((point) => point.value));
	const high = Math.max(...data.map((point) => point.value));
	const padding = Math.max(0.05, (high - low) * 0.12);
	const left = high >= 60 ? 60 : 40;
	const right = width - 10;
	const bottom = height - 30;
	const y = scaleLinear({
		domain: [Math.max(0, low - padding), high + padding],
		range: [bottom, 10],
		nice: 4,
	});
	const last = data.length - 1;
	const x = (i: number) => left + (i / last) * (right - left);
	const points = data.map((point, i) => `${x(i)},${y(point.value)}`).join(' ');
	const start = data[0].timestamp;
	const end = data[last].timestamp;
	const sameDay = start && end && new Date(start).toDateString() === new Date(end).toDateString();
	const date = new Intl.DateTimeFormat(
		undefined,
		sameDay
			? {
					hour: 'numeric',
					minute: '2-digit',
					second: end - start < 60_000 ? '2-digit' : undefined,
				}
			: {month: 'short', day: 'numeric'},
	);
	const ticks = Math.min(last, Math.max(1, Math.floor((right - left) / 125)));
	const active = hover !== null && data[hover] ? hover : last;
	const activeX = x(active);
	const activeY = y(data[active].value);
	const tooltipX = Math.min(right - 46, Math.max(left + 46, activeX));
	const tooltipY = activeY < 58 ? activeY + 12 : activeY - 56;
	if (right <= left || bottom <= 10) return null;

	return (
		<svg
			width={width}
			height={height}
			role="img"
			aria-label="Completed solve times from oldest to newest"
			onPointerMove={(event) => {
				const offset = event.clientX - event.currentTarget.getBoundingClientRect().left;
				setHover(
					Math.min(
						last,
						Math.max(0, Math.round(((offset - left) / (right - left)) * last)),
					),
				);
			}}
			onPointerLeave={() => setHover(null)}
			onPointerCancel={() => setHover(null)}
		>
			<defs>
				<linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
					<stop stopColor="currentColor" stopOpacity=".23" />
					<stop offset="1" stopColor="currentColor" stopOpacity=".01" />
				</linearGradient>
			</defs>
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
			<polygon
				points={`${left},${bottom} ${points} ${right},${bottom}`}
				fill={`url(#${gradient})`}
			/>
			<polyline
				points={points}
				fill="none"
				stroke="currentColor"
				strokeWidth="2.25"
				strokeLinejoin="round"
				strokeLinecap="round"
			/>
			{data.length < 20 &&
				data.map((point, i) => (
					<circle key={i} cx={x(i)} cy={y(point.value)} r="3" fill="currentColor" />
				))}
			{Array.from({length: ticks + 1}, (_, tick) => {
				const i = Math.round((tick * last) / ticks);
				const timestamp = data[i].timestamp;
				const label =
					timestamp && start !== end
						? date.format(timestamp)
						: i === 0
							? 'Oldest'
							: i === last
								? 'Latest'
								: '';
				return (
					<text
						key={i}
						x={x(i)}
						y={height - 3}
						textAnchor={i === 0 ? 'start' : i === last ? 'end' : 'middle'}
					>
						{label}
					</text>
				);
			})}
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
					<g transform={`translate(${tooltipX},${tooltipY})`}>
						<rect
							x="-46"
							width="92"
							height="44"
							rx="7"
							className="fill-module stroke-text/20"
						/>
						<text y="17" textAnchor="middle" className="fill-text font-semibold">
							{getTimeString(data[active].value)}
						</text>
						<text y="33" textAnchor="middle">
							{data[active].timestamp ? date.format(data[active].timestamp) : null}
						</text>
					</g>
				</g>
			)}
			<circle cx={activeX} cy={activeY} r="9" fill="currentColor" opacity=".18" />
			<circle cx={activeX} cy={activeY} r="4" fill="currentColor" />
		</svg>
	);
}

interface Bucket {
	low: number;
	high: number;
	count: number;
}

function Distribution({buckets, width, height}: ChartSize & {buckets: Bucket[]}) {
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
