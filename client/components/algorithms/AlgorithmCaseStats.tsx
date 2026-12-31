import TimeChart from '@/components/modules/time-chart/TimeChart';
import SolveInfoDialog from '@/components/solve-info/SolveInfoDialog';
import {Button} from '@/components/ui/button';
import {Card} from '@/components/ui/card';
import {AlgorithmWithProgress} from '@/db/algorithms/init';
import {fetchSolves} from '@/db/solves/query';
import {Solve} from '@/types/solve';
import {cn} from '@/util/cn';
import {getFullFormattedDate} from '@/util/dates';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {getBasicPlural} from '@/util/strings/plural';
import {getTimeString} from '@/util/time';
import {CaretRight, ChartLine, Cube, Trophy} from 'phosphor-react';
import React, {useState} from 'react';

const dateFormat = new Intl.DateTimeFormat(undefined, {
	month: 'short',
	day: 'numeric',
	hour: 'numeric',
	minute: '2-digit',
});

function CaseHistory({solves, best}: {solves: Solve[]; best?: number}) {
	const [selected, setSelected] = useState<Solve | null>(null);
	const [limit, setLimit] = useState(20);

	return (
		<Card className="min-w-0 gap-3 p-5">
			<div className="flex items-center justify-between gap-2">
				<h2 className="text-lg font-semibold">History</h2>
				<span className="text-text/55 text-sm">{getBasicPlural(solves, 'solve')}</span>
			</div>
			<div className="divide-tmo-module/10 max-h-64 divide-y overflow-y-auto">
				{solves.slice(0, limit).map((solve, index) => (
					<button
						key={solve.id}
						type="button"
						className="text-text hover:bg-text/5 focus-visible:outline-primary flex w-full cursor-pointer items-center gap-2 rounded-sm py-3 text-left text-sm tabular-nums focus-visible:-outline-offset-2"
						onClick={() => setSelected(solve)}
					>
						<span className="text-text/45 min-w-6 text-xs">
							{solves.length - index}
						</span>
						<span
							className={cn('font-mono text-base font-semibold', {
								'text-error': solve.dnf,
							})}
						>
							{solve.dnf ? 'DNF' : getTimeString(solve)}
							{solve.plus_two && (
								<span className="text-warning ml-1 text-xs">+2</span>
							)}
						</span>
						{!solve.dnf && solve.time === best && (
							<Trophy
								aria-label="Best time"
								className="size-4 text-amber-400"
								weight="fill"
							/>
						)}
						{solve.source_solve_id && (
							<Cube
								aria-label="From a smart cube solve"
								className="text-info size-4"
							/>
						)}
						<span
							className="text-text/60 ml-auto text-xs"
							title={
								solve.started_at
									? getFullFormattedDate(solve.started_at)
									: undefined
							}
						>
							{solve.started_at ? dateFormat.format(solve.started_at) : ''}
						</span>
						<CaretRight className="text-text/40" aria-hidden />
					</button>
				))}
				{limit < solves.length && (
					<Button
						variant="ghost"
						size="sm"
						className="w-full"
						onClick={() => setLimit(limit + 20)}
					>
						Show more
					</Button>
				)}
			</div>
			<SolveInfoDialog
				solve={selected}
				onOpenChange={(open) => {
					if (!open) setSelected(null);
				}}
			/>
		</Card>
	);
}

export default function AlgorithmCaseStats({algo}: {algo: AlgorithmWithProgress}) {
	useSolveDb();
	const filter = {event_type: algo.event_type, trainer_name: algo.id};
	const solves = fetchSolves(filter);
	if (!solves.length) {
		return (
			<Card className="flex-row items-center gap-4 p-6">
				<ChartLine className="text-text/50 size-8 shrink-0" aria-hidden />
				<div>
					<h2 className="text-lg font-semibold">No solves yet</h2>
					<p className="text-text/60 mt-1 text-sm">
						Drill this case to see your best time, median and solve history here.
					</p>
				</div>
			</Card>
		);
	}

	const times = solves
		.filter((solve) => !solve.dnf && solve.time > 0)
		.map((solve) => solve.time)
		.sort((a, b) => a - b);
	const middle = Math.floor(times.length / 2);
	const stats = times.length
		? {
				Best: times[0],
				Median: times.length % 2 ? times[middle] : (times[middle - 1] + times[middle]) / 2,
				Mean: times.reduce((sum, time) => sum + time, 0) / times.length,
			}
		: null;

	return (
		<div className="grid gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(320px,1fr)]">
			<Card className="min-w-0 gap-4 p-5">
				<h2 className="text-lg font-semibold">Solve times</h2>
				{stats ? (
					<>
						<dl className="divide-tmo-module/10 grid grid-cols-3 divide-x">
							{Object.entries(stats).map(([label, value]) => (
								<div key={label} className="px-3 first:pl-0 sm:px-5">
									<dt className="text-text/60 text-sm">{label}</dt>
									<dd className="mt-1 font-mono text-xl font-medium sm:text-2xl">
										{getTimeString(value)}
									</dd>
								</div>
							))}
						</dl>
						<div className="h-44">
							<TimeChart filterOptions={filter} />
						</div>
					</>
				) : (
					<p className="text-text/60 text-sm">Complete a solve to see your times here.</p>
				)}
			</Card>
			<CaseHistory solves={solves} best={times[0]} />
		</div>
	);
}
