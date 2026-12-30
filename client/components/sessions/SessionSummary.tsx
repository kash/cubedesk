import SolveInfoDialog from '@/components/solve-info/SolveInfoDialog';
import {FilterSolvesOptions} from '@/db/solves/query';
import {getTotalSolveTime} from '@/db/solves/stats/count';
import {getCurrentAverage} from '@/db/solves/stats/solves/average/average';
import {getSinglePB} from '@/db/solves/stats/solves/single/single-pb';
import {Solve} from '@/types/solve';
import {cn} from '@/util/cn';
import {getTimeString} from '@/util/time';
import {ChartLine, Hash, Timer, Trophy} from 'phosphor-react';
import React, {useState} from 'react';

interface Props {
	filterOptions: FilterSolvesOptions;
	count: number;
}

export default function SessionSummary({filterOptions, count}: Props) {
	const [selected, setSelected] = useState<Solve | null>(null);
	const best = getSinglePB(filterOptions)?.solve;
	const average = getCurrentAverage(filterOptions, 5);
	const duration = getTotalSolveTime(filterOptions);

	return (
		<>
			<dl className="sessions-summary">
				<div>
					<dt>
						<Trophy className="sessions-accent" weight="fill" /> Best single
					</dt>
					<dd>
						{best ? (
							<button
								type="button"
								className="sessions-accent p-0 underline-offset-4 hover:underline focus-visible:underline"
								title="View best solve"
								onClick={() => setSelected(best)}
							>
								{getTimeString(best)}
							</button>
						) : (
							'—'
						)}
					</dd>
				</div>
				<div>
					<dt>
						<ChartLine /> Current ao5
					</dt>
					<dd>
						{average ? (
							getTimeString(average.time)
						) : (
							<span className="flex flex-col gap-1.5 text-xs font-normal tracking-normal">
								<span className="flex gap-1" aria-hidden>
									{[1, 2, 3, 4, 5].map((n) => (
										<span
											key={n}
											className={cn('h-1 w-4 rounded-full', {
												'bg-text/15': n > count,
												'bg-text/80': n <= count,
											})}
										/>
									))}
								</span>
								{5 - count} more {count === 4 ? 'solve' : 'solves'}
							</span>
						)}
					</dd>
				</div>
				<div>
					<dt>
						<Hash /> Total solves
					</dt>
					<dd>{count.toLocaleString()}</dd>
				</div>
				<div>
					<dt>
						<Timer /> Time spent
					</dt>
					<dd>
						{getTimeString(duration)}
						{duration < 60 && 's'}
					</dd>
				</div>
			</dl>
			<SolveInfoDialog
				solve={selected}
				onOpenChange={(open) => {
					if (!open) setSelected(null);
				}}
			/>
		</>
	);
}
