import {STEP_NAME_MAP} from '@/components/solve-info/util/consts';
import {getSolveStepsWithoutParents} from '@/components/solve-info/util/solution';
import {SolveAnalysis} from '@/types/solve';
import {getTimeString} from '@/util/time';
import React from 'react';

interface Props {
	solve: SolveAnalysis;
	metric: 'recognition_time' | 'execution_time';
}

export default function StepTimeChart({solve, metric}: Props) {
	const steps = getSolveStepsWithoutParents(solve);
	const total = steps.reduce((sum, step) => sum + (step.total_time ?? 0), 0);
	const time = steps.reduce((sum, step) => sum + step[metric], 0);
	const title = metric === 'recognition_time' ? 'Recognition Time' : 'Execution Time';

	return (
		<div>
			<div className="mb-5 flex items-center justify-between">
				<h3 className="text-text text-[1.1rem] font-semibold">{title}</h3>
				<span className="text-text/70 tabular-nums">{getTimeString(time, 3)}s</span>
			</div>
			{metric === 'recognition_time' && (
				<p className="text-text/60 -mt-3 mb-4 text-xs">
					Estimated from the gap before each step’s first turn.
				</p>
			)}
			<div className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-x-4 gap-y-2 text-sm">
				{steps.map((step) => {
					const percent = total > 0 ? (step[metric] / total) * 100 : 0;
					return (
						<React.Fragment key={step.step_name}>
							<span className="text-text font-medium">
								{STEP_NAME_MAP[step.step_name]}
								{step.slot && (
									<span className="text-text/60 ml-2">{step.slot}</span>
								)}
							</span>
							<div className="bg-button h-[5px] overflow-hidden rounded-full">
								<div
									className="bg-primary h-full rounded-full"
									style={{width: `${percent}%`}}
								/>
							</div>
							<span className="text-text/80 text-right tabular-nums">
								{getTimeString(step[metric], 3)}s
							</span>
							<span className="text-text/60 text-right tabular-nums">
								{percent.toFixed(1)}%
							</span>
						</React.Fragment>
					);
				})}
			</div>
		</div>
	);
}
