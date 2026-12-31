import type {trpc} from '@/util/trpc';
import Avatar from '@/components/common/avatar/Avatar';
import Loading from '@/components/common/Loading';
import {getMatchPath} from '@/components/play/helpers/links';
import {Badge} from '@/components/ui/badge';
import {Button} from '@/components/ui/button';
import {api} from '@/util/api';
import {cn} from '@/util/cn';
import {getDateFromNow, getFullFormattedDate} from '@/util/dates';
import {CaretRight, ChartLineUp, ClockCounterClockwise, Sword} from 'phosphor-react';
import React, {useId, useState} from 'react';
import {Link} from 'react-router-dom';

type Overview = Awaited<ReturnType<typeof trpc.match.rankedOverview.query>>;
type RecentMatch = Overview['matches'][number];

export default function RankedOverview() {
	const {data, isPending, refetch} = api.match.rankedOverview.useQuery();

	if (isPending) return <Loading />;
	if (!data) {
		return (
			<div className="flex flex-col items-center gap-3 py-10" role="alert">
				Couldn’t load your ranked matches.
				<Button variant="secondary" onClick={() => refetch()}>
					Try again
				</Button>
			</div>
		);
	}

	const {wins, losses, matches, elo} = data;
	const played = wins + losses;
	const changes = matches
		.map(({eloChange}) => eloChange)
		.filter((change) => change !== null)
		.reverse();
	const net = changes.reduce((total, change) => total + change, 0);

	return (
		<div className="@container/record min-w-0 space-y-5">
			<section className="border-tmo-module/10 bg-tmo-module/[0.025] rounded-2xl border">
				<div className="flex items-center justify-between gap-4 p-5 @lg/record:gap-10 @lg/record:p-7">
					<div className="shrink-0">
						<h2 className="text-text/75 flex items-center gap-2 text-sm font-medium">
							<ChartLineUp weight="bold" className="size-5 text-amber-500" />
							3×3 Elo
						</h2>
						<div className="my-2 text-4xl font-semibold tracking-tight tabular-nums @lg/record:text-5xl">
							{elo.toLocaleString()}
						</div>
						<div className="text-text/60 text-xs @lg/record:text-sm">
							{changes.length ? (
								<>
									<EloChange value={net} />{' '}
									{changes.length === 1
										? 'last match'
										: `in ${changes.length} matches`}
								</>
							) : (
								'Current rating'
							)}
						</div>
					</div>
					{changes.length > 0 && <RatingTrend changes={changes} />}
				</div>
				<dl className="border-tmo-module/10 divide-tmo-module/10 grid grid-cols-4 divide-x border-t py-5 text-center">
					<Stat label="Matches" value={played.toLocaleString()} />
					<Stat label="Wins" value={wins.toLocaleString()} color="bg-emerald-500" />
					<Stat label="Losses" value={losses.toLocaleString()} color="bg-rose-400" />
					<Stat
						label="Win rate"
						value={played ? `${Math.round((100 * wins) / played)}%` : '—'}
					/>
				</dl>
			</section>
			<RecentMatches matches={matches} />
		</div>
	);
}

function Stat({label, value, color}: {label: string; value: string; color?: string}) {
	return (
		<div>
			<dt className="text-text/60 flex items-center justify-center gap-1.5 text-xs @lg/record:text-sm">
				{color && <span className={cn('size-1.5 rounded-full', color)} />}
				{label}
			</dt>
			<dd className="mt-1 text-lg font-semibold tabular-nums @lg/record:text-2xl">{value}</dd>
		</div>
	);
}

function EloChange({value}: {value: number}) {
	return (
		<span
			className={cn('font-semibold tabular-nums', {
				'text-[color:color-mix(in_srgb,rgb(var(--theme-text))_22%,#10b981)]': value > 0,
				'text-[color:color-mix(in_srgb,rgb(var(--theme-text))_22%,#f87171)]': value < 0,
			})}
		>
			{value > 0 ? '+' : ''}
			{value}
		</span>
	);
}

function RatingTrend({changes}: {changes: number[]}) {
	const gradientId = useId();
	const points = [0];
	for (const change of changes) {
		points.push(points[points.length - 1] + change);
	}
	const low = Math.min(...points);
	const high = Math.max(...points);
	const coords = points.map((point, i) => ({
		x: (100 * i) / changes.length,
		y: low === high ? 50 : 85 - (70 * (point - low)) / (high - low),
	}));
	const line = coords.map(({x, y}) => `${x},${y}`).join(' ');

	return (
		<div
			className="relative mr-2 h-20 min-w-0 flex-1 text-amber-500 @lg/record:h-28"
			role="img"
			aria-label={`Elo changes from oldest to newest, ${changes.join(', ')}`}
		>
			<svg
				className="size-full overflow-visible"
				viewBox="0 0 100 100"
				preserveAspectRatio="none"
			>
				<defs>
					<linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
						<stop stopColor="currentColor" stopOpacity=".2" />
						<stop offset="1" stopColor="currentColor" stopOpacity="0" />
					</linearGradient>
				</defs>
				{[15, 50, 85].map((y) => (
					<line
						key={y}
						x2="100"
						y1={y}
						y2={y}
						className="stroke-text/10"
						strokeDasharray="3 5"
						vectorEffect="non-scaling-stroke"
					/>
				))}
				<polygon points={`0,100 ${line} 100,100`} fill={`url(#${gradientId})`} />
				<polyline
					points={line}
					fill="none"
					stroke="currentColor"
					strokeWidth="2.5"
					strokeLinejoin="round"
					vectorEffect="non-scaling-stroke"
				/>
			</svg>
			{coords.map(({x, y}, i) => (
				<span
					key={i}
					style={{left: `${x}%`, top: `${y}%`}}
					className="bg-background absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-current last:size-2.5 last:bg-current last:ring-4 last:ring-amber-500/20"
				/>
			))}
		</div>
	);
}

function RecentMatches({matches}: {matches: RecentMatch[]}) {
	const [expanded, setExpanded] = useState(false);

	return (
		<section className="border-tmo-module/10 bg-tmo-module/[0.025] @container rounded-2xl border">
			<h2 className="flex items-center gap-2.5 p-5 text-lg font-medium tracking-tight @lg/record:px-7">
				<ClockCounterClockwise weight="bold" className="text-text/60 size-5" />
				Recent matches
			</h2>
			{matches.length ? (
				<>
					<table
						aria-label="Recent ranked 3×3 matches"
						className="w-full table-fixed text-left text-sm"
					>
						<thead className="text-text/60 border-tmo-module/10 bg-tmo-module/[0.025] border-y text-xs">
							<tr>
								<th className="py-2 pl-4 font-medium @lg/record:pl-7">Opponent</th>
								<th className="w-21 font-medium @lg/record:w-28">Result</th>
								<th className="w-11 text-right font-medium @lg/record:w-16">Elo</th>
								<th className="hidden w-32 text-right font-medium @lg/record:table-cell">
									Played
								</th>
								<th className="w-9 @lg/record:w-14" aria-label="View match" />
							</tr>
						</thead>
						<tbody className="divide-tmo-module/10 divide-y">
							{(expanded ? matches : matches.slice(0, 5)).map((match) => (
								<MatchRow key={match.code} match={match} />
							))}
						</tbody>
					</table>
					{matches.length > 5 && (
						<div className="border-tmo-module/10 border-t p-2 text-center">
							<Button
								variant="ghost"
								size="sm"
								aria-expanded={expanded}
								onClick={() => setExpanded(!expanded)}
							>
								{expanded ? 'Show less' : `Show last ${matches.length} matches`}
							</Button>
						</div>
					)}
				</>
			) : (
				<div className="flex flex-col items-center gap-2 px-5 pt-5 pb-12 text-center">
					<Sword weight="duotone" className="mb-1 size-10 text-amber-500" />
					<h3 className="font-medium">Ready for your first 1v1?</h3>
					<p className="text-text/60 m-0 max-w-xs text-sm leading-relaxed">
						Join the ranked lobby and warm up while you wait. Only ranked matches affect
						your Elo.
					</p>
				</div>
			)}
		</section>
	);
}

function MatchRow({match}: {match: RecentMatch}) {
	const {code, opponent, won, eloChange, refunded, endedAt, score, reason} = match;
	const date = endedAt && (
		<time dateTime={endedAt} title={getFullFormattedDate(endedAt)}>
			{getDateFromNow(endedAt)}
		</time>
	);

	return (
		<tr className="group hover:bg-tmo-module/5">
			<td className="py-4 pr-2 pl-4 @lg/record:pl-7">
				{opponent?.username ? (
					<div className="focus-within:ring-primary/50 relative z-10 w-fit max-w-full rounded-md focus-within:ring-2">
						<Avatar user={opponent} small hideBadges />
					</div>
				) : (
					<span className="text-text/60">Opponent unavailable</span>
				)}
				<div className="text-text/60 mt-1 text-xs @lg/record:hidden">{date}</div>
			</td>
			<td className="align-middle">
				<div className="flex flex-wrap items-center gap-x-2 gap-y-1">
					<Badge size="sm" variant={won ? 'success' : 'destructive'} className="w-11">
						{won ? 'Won' : 'Lost'}
					</Badge>
					{reason && reason !== 'SCORE' ? (
						<span className="text-text/60 text-xs">
							{reason === 'RESIGNATION' ? 'Resignation' : 'Forfeit'}
						</span>
					) : (
						<span className="tabular-nums">{score?.join('–')}</span>
					)}
				</div>
			</td>
			<td className="text-right align-middle">
				{refunded ? (
					<span title={won ? 'Elo gain reversed' : 'Elo refunded'} className="text-text/60 text-xs">
						{won ? 'Reversed' : 'Refund'}
					</span>
				) : eloChange === null ? (
					'—'
				) : (
					<EloChange value={eloChange} />
				)}
			</td>
			<td className="text-text/60 hidden text-right align-middle @lg/record:table-cell">
				{date}
			</td>
			<td className="relative align-middle">
				<Link
					className="text-text/40 group-hover:text-text focus-visible:after:ring-primary/50 flex justify-center after:absolute after:inset-y-0 after:right-0 after:w-[100cqw] focus-visible:after:ring-2"
					to={getMatchPath(code)}
					aria-label={`View match against ${opponent?.username ?? 'unavailable opponent'}`}
				>
					<CaretRight weight="bold" />
				</Link>
			</td>
		</tr>
	);
}
