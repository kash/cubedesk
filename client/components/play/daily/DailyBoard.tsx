import Avatar from '@/components/common/avatar/Avatar';
import Loading from '@/components/common/Loading';
import {Button} from '@/components/ui/button';
import {ToggleGroup, ToggleGroupItem} from '@/components/ui/toggle-group';
import {api} from '@/util/api';
import {cn} from '@/util/cn';
import {useMe} from '@/util/hooks/useMe';
import {getTimeString} from '@/util/time';
import {LockSimple, Trophy} from 'phosphor-react';
import React, {useState} from 'react';

export default function DailyBoard({today, submitted}: {today: number; submitted: boolean}) {
	const [yesterday, setYesterday] = useState(false);
	const locked = !yesterday && !submitted;
	const me = useMe();
	const {data, isPending, refetch} = api.dailyScramble.board.useQuery(
		{day: yesterday ? today - 86_400_000 : today},
		{enabled: !locked, refetchInterval: yesterday ? false : 60_000},
	);
	return (
		<section className="border-tmo-module/10 bg-tmo-module/[0.025] overflow-hidden rounded-2xl border">
			<header className="flex flex-wrap items-center justify-between gap-3 p-5 sm:px-7">
				<h2 className="flex items-center gap-2 text-lg font-medium tracking-tight">
					<Trophy weight="fill" className="size-5 text-amber-500" />
					Leaderboard
				</h2>
				<ToggleGroup
					type="single"
					size="sm"
					className="bg-tmo-module/5 p-1"
					aria-label="Leaderboard day"
					value={yesterday ? 'yesterday' : 'today'}
					onValueChange={(day) => {
						if (day) setYesterday(day === 'yesterday');
					}}
				>
					<ToggleGroupItem value="today">Today</ToggleGroupItem>
					<ToggleGroupItem value="yesterday">Yesterday</ToggleGroupItem>
				</ToggleGroup>
			</header>
			{locked || data === null ? (
				<LockedBoard />
			) : isPending ? (
				<Loading />
			) : !data ? (
				<Button className="m-5" variant="secondary" onClick={() => refetch()}>
					Retry loading leaderboard
				</Button>
			) : !data.total ? (
				<div className="text-text/60 px-5 py-10 text-center text-sm">
					{yesterday ? 'No times posted yesterday.' : 'No ranked times yet.'}
				</div>
			) : (
				<>
					{data.myRank && data.myTime && (
						<div
							role="status"
							className="mx-5 mb-5 flex items-center justify-between gap-3 rounded-xl bg-sky-500/10 px-4 py-3 text-sm tabular-nums sm:mx-7"
						>
							<span>
								You ranked <strong>#{data.myRank}</strong> of {data.total}
							</span>
							<strong>{getTimeString(data.myTime / 1000, 3)}</strong>
						</div>
					)}
					<table className="w-full table-fixed text-left text-sm tabular-nums">
						<thead className="border-tmo-module/10 text-text/60 bg-tmo-module/[0.025] border-y text-xs">
							<tr>
								<th className="w-14 py-2 pl-5 font-medium sm:w-20 sm:pl-7">Rank</th>
								<th className="font-medium">Cuber</th>
								<th className="w-32 pr-5 text-right font-medium sm:pr-7">Time</th>
							</tr>
						</thead>
						<tbody className="divide-tmo-module/10 divide-y [&_td]:py-3 [&_td]:align-middle">
							{data.leaders.map(({user, rank, timeMs, plusTwo}) => (
								<tr
									key={user.id}
									className={cn({'bg-sky-500/5': user.id === me.id})}
								>
									<td className="text-text/65 pl-5 sm:pl-7">{rank}</td>
									<td>
										<Avatar user={user} small hideBadges />
									</td>
									<td className="pr-5 text-right font-medium sm:pr-7">
										{plusTwo && (
											<span className="text-text/60 mr-1 text-xs">+2</span>
										)}
										{getTimeString(timeMs / 1000, 3)}
									</td>
								</tr>
							))}
						</tbody>
					</table>
					{data.total > data.leaders.length && (
						<p className="text-text/60 p-4 text-center text-sm">
							Top {data.leaders.length} of {data.total} cubers
						</p>
					)}
				</>
			)}
		</section>
	);
}

const preview = [
	['Orbit', '6.248', 'bg-sky-500'],
	['CornerTwist', '7.032', 'bg-amber-500'],
	['Zigzag', '7.519', 'bg-violet-500'],
	['BlueCross', '8.105', 'bg-teal-500'],
	['Pixel', '8.672', 'bg-rose-500'],
];

function LockedBoard() {
	return (
		<div className="border-tmo-module/10 relative overflow-hidden border-t">
			<div
				aria-hidden
				className="divide-tmo-module/10 divide-y opacity-60 blur-sm select-none"
			>
				{preview.map(([name, time, color], index) => (
					<div
						key={name}
						className="flex items-center gap-2 px-5 py-3 text-sm tabular-nums sm:px-7"
					>
						<span className="w-7 sm:w-11">{index + 1}</span>
						<span className={cn('size-7 rounded-full', color)} />
						<span className="flex-1 text-base font-medium">{name}</span>
						<span>{time}</span>
					</div>
				))}
			</div>
			<div className="absolute inset-0 grid place-items-center px-5">
				<p className="border-tmo-module/10 bg-background/95 flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium shadow-sm">
					<LockSimple aria-hidden weight="fill" className="size-4 shrink-0" />
					Submit your result to see today’s leaderboard.
				</p>
			</div>
		</div>
	);
}
