import {TrainerAlgorithmExtended} from '@/db/trainer/init';
import React from 'react';

interface Props {
	algos: TrainerAlgorithmExtended[];
}

export default function TrainerProgress({algos}: Props) {
	const total = algos.length;
	if (!total) return null;

	const learned = algos.filter((algo) => algo.learning_state === 'learned').length;
	const learning = algos.filter((algo) => algo.learning_state === 'learning').length;
	const percent = (count: number) => `${(count / total) * 100}%`;

	return (
		<div className="mb-5 flex flex-col gap-2">
			<div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
				<p className="mb-0">
					<span className="text-base font-semibold">{learned}</span>
					<span className="text-text/60">{` / ${total} learned`}</span>
				</p>
				<div className="text-text/60 flex gap-4">
					<span className="flex items-center gap-1.5">
						<span className="size-2 rounded-full bg-green-500" aria-hidden />
						{`${learned} learned`}
					</span>
					<span className="flex items-center gap-1.5">
						<span className="size-2 rounded-full bg-amber-500" aria-hidden />
						{`${learning} learning`}
					</span>
					<span className="flex items-center gap-1.5">
						<span className="bg-text/20 size-2 rounded-full" aria-hidden />
						{`${total - learned - learning} not started`}
					</span>
				</div>
			</div>
			<div
				className="bg-text/10 flex h-2 w-full overflow-hidden rounded-full"
				role="img"
				aria-label={`${learned} of ${total} learned, ${learning} learning`}
			>
				<div className="h-full bg-green-500" style={{width: percent(learned)}} />
				<div className="h-full bg-amber-500" style={{width: percent(learning)}} />
			</div>
		</div>
	);
}
