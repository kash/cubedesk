import {cn} from '@/util/cn';
import React from 'react';

interface Props {
	learned: number;
	notLearned: number;
	total: number;
	showPercent?: boolean;
	className?: string;
}

export default function AlgorithmLearned({
	learned,
	notLearned,
	total,
	showPercent,
	className,
}: Props) {
	const learnedPercent = total ? (learned / total) * 100 : 0;
	const notLearnedPercent = total ? (notLearned / total) * 100 : 0;
	const label = `${learned} of ${total} learned${notLearned ? `, ${notLearned} not learned` : ''}`;

	return (
		<div className={cn('w-full', className)} role="img" aria-label={label} title={label}>
			<div className="flex items-baseline justify-between gap-2 text-sm" aria-hidden>
				<span className="whitespace-nowrap">
					<span className="font-semibold">{learned}</span>
					<span className="text-text/60">{` / ${total} learned`}</span>
				</span>
				{showPercent && (
					<span className="text-text/60 tabular-nums">{Math.round(learnedPercent)}%</span>
				)}
			</div>
			<div className="bg-text/10 mt-1.5 flex h-1.5 w-full overflow-hidden rounded-full">
				<span className="bg-green-500" style={{width: `${learnedPercent}%`}} />
				<span className="bg-amber-500" style={{width: `${notLearnedPercent}%`}} />
			</div>
		</div>
	);
}
