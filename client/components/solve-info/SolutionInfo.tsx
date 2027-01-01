import CopyText from '@/components/common/CopyText';
import {getSolveStepsWithChildren, stepLabel} from '@/components/solve-info/util/solution';
import {Separator} from '@/components/ui/separator';
import {decodeSmartTurns} from '@/shared/smart_turns';
import {Solve, SolveAnalysis, SolveStepSummary} from '@/types/solve';
import {processSmartTurns} from '@/util/smart_scramble';
import {getTimeString} from '@/util/time';
import {clsx} from 'clsx';
import React, {ReactNode} from 'react';

interface Props {
	solve: SolveAnalysis & (Pick<Solve, 'smart_turns'> | {solution: string});
}

export default function SolutionInfo(props: Props) {
	const {solve} = props;
	const steps = getSolveStepsWithChildren(solve);

	// Solution info only renders for smart-cube solves, which always carry these
	const smartTurnCount = solve.smart_stats?.turn_count ?? solve.smart_turn_count ?? 0;
	const rawTime = solve.smart_stats?.duration ?? solve.raw_time ?? solve.time;
	const tps =
		solve.smart_stats?.tps ??
		(rawTime > 0 ? Math.floor((smartTurnCount / rawTime) * 100) / 100 : 0);

	// Accepts the narrow shape this helper reads so both real SolveMethodSteps
	// and the synthetic "full solve" summary step can be rendered
	function getStep(
		step: Pick<
			SolveStepSummary,
			'step_name' | 'tps' | 'turn_count' | 'total_time' | 'turns' | 'slot' | 'case_name'
		>,
		isChild: boolean,
		children?: ReactNode[],
	) {
		return (
			<div
				key={step.step_name}
				className={clsx('border-button box-border w-full rounded border-2 p-2.5', {
					'mt-[5px] mb-2.5 ml-2.5': isChild,
				})}
			>
				<div className="flex w-full flex-row items-start justify-between">
					<div className="flex flex-col items-start">
						<span className="text-text mb-0 w-auto font-bold">
							{stepLabel(step, solve.smart_stats?.cross_face)}
						</span>
						<div className="mt-1.5 flex flex-row flex-wrap">
							<span className="border-info text-text mr-3 table border-t-[3px] pt-0.5 text-[0.9rem] font-medium opacity-70">
								{getTimeString(step.total_time ?? 0)}s
							</span>
							<span className="border-success text-text mr-3 table border-t-[3px] pt-0.5 text-[0.9rem] font-medium opacity-70">
								{step.turn_count} Turns
							</span>
							<span className="border-warning text-text mr-3 table border-t-[3px] pt-0.5 text-[0.9rem] font-medium opacity-70">
								{step.tps} TPS
							</span>
						</div>
					</div>

					<CopyText
						text={step.turns ?? ''}
						buttonProps={{
							children: 'Copy moves',
						}}
					/>
				</div>
				{children ? (
					<div className="mt-[15px] mr-5 mb-2.5">{children}</div>
				) : (
					<p className="text-text mt-1.5 mb-[7px] font-mono">{step.turns}</p>
				)}
			</div>
		);
	}

	const moves = solve.smart_stats?.moves;
	let solution = '';
	try {
		solution = moves?.length
			? [solve.smart_stats?.orientation, ...processSmartTurns(moves, true)]
					.filter(Boolean)
					.join(' ')
			: 'solution' in solve
				? solve.solution
				: processSmartTurns(decodeSmartTurns(solve.smart_turns ?? ''), true).join(' ');
	} catch {
		// A solve whose turns can't be read still shows its steps
	}

	const stepsBody: ReactNode[] = [];
	for (const step of steps) {
		let children: ReactNode[] | undefined;
		if (step.children.length) {
			children = step.children.map((child) => getStep(child, true));
		}

		stepsBody.push(getStep(step.step, false, children));
	}

	return (
		<div className="relative flex min-h-[150px] w-full flex-col items-start pb-[45px]">
			<div className="flex w-full flex-col gap-[15px]">{stepsBody}</div>
			<Separator className="my-6" />
			{getStep(
				{
					step_name: 'full',
					tps,
					turn_count: smartTurnCount,
					total_time: rawTime,
					turns: solution,
					slot: null,
					case_name: null,
				},
				false,
			)}
		</div>
	);
}
