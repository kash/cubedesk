import LastLayerCases from '@/components/solve-info/stats-info/LastLayerCases';
import StepPie from '@/components/solve-info/stats-info/StepPie';
import StepTimeChart from '@/components/solve-info/stats-info/StepTimeChart';
import {Separator} from '@/components/ui/separator';
import {SMART_PAUSE_MS} from '@/shared/smart_turns';
import {SolveAnalysis} from '@/types/solve';
import {getTimeString} from '@/util/time';
import {
	Activity,
	ArrowCounterClockwise,
	ArrowsClockwise,
	Hourglass,
	Pause,
	Timer,
} from 'phosphor-react';
import React, {ReactNode} from 'react';

interface Props {
	solve: SolveAnalysis;
}

export default function StatsInfo(props: Props) {
	const {solve} = props;

	const time = solve.raw_time ?? solve.time;
	const smartTurnCount = solve.smart_stats?.turn_count ?? solve.smart_turn_count ?? 0;
	const smartInspectionTime = solve.inspection_time;
	const tps =
		solve.smart_stats?.tps ?? (time > 0 ? Math.floor((smartTurnCount / time) * 100) / 100 : 0);
	const hasSteps = !!solve.solve_method_steps?.length;
	const stats = solve.smart_stats;

	function getStatCard(icon: ReactNode, title: string, val: number | string) {
		return (
			<div className="bg-button/60 text-text flex min-w-0 flex-col gap-1.5 rounded-xl p-2.5 sm:p-3.5">
				<div className="text-text/60 flex flex-row items-center gap-1.5 text-xs">
					{icon}
					<span className="truncate">{title}</span>
				</div>
				<span className="text-lg font-bold tabular-nums sm:text-2xl">{val}</span>
			</div>
		);
	}

	return (
		<div className="w-full">
			<div className="grid grid-cols-3 gap-2.5">
				{getStatCard(<ArrowsClockwise className="shrink-0" />, 'TPS', tps)}
				{getStatCard(
					<Timer className="shrink-0" />,
					'Inspection',
					smartInspectionTime != null ? smartInspectionTime + 's' : '-',
				)}
				{getStatCard(
					<ArrowCounterClockwise className="shrink-0" />,
					'Turns',
					smartTurnCount,
				)}
				{stats && stats.duration > 0 && (
					<>
						{getStatCard(
							<Activity className="shrink-0" />,
							'Fluency',
							`${Math.round(stats.fluency * 100)}%`,
						)}
						{getStatCard(<Pause className="shrink-0" />, 'Pauses', stats.pause_count)}
						{getStatCard(
							<Hourglass className="shrink-0" />,
							'Pause time',
							`${getTimeString(stats.pause_time, 2)}s`,
						)}
					</>
				)}
			</div>
			{stats && stats.duration > 0 && (
				<p className="text-text/60 mt-2 text-xs">
					Pauses are gaps of {SMART_PAUSE_MS / 1000}s or more between turns.
					{stats.pause_count > 0 &&
						` Longest pause was ${getTimeString(stats.longest_pause, 3)}s.`}
				</p>
			)}
			{/* Puzzles without step detection, like 2x2, only get the overall stats */}
			{hasSteps ? (
				<>
					<Separator className="my-6" />
					<div className="relative box-border w-full p-0">
						<StepPie solve={solve} />
					</div>
					<Separator className="my-6" />
					<StepTimeChart solve={solve} metric="execution_time" />
					<Separator className="my-6" />
					<StepTimeChart solve={solve} metric="recognition_time" />
				</>
			) : null}
			<LastLayerCases solve={solve} />
		</div>
	);
}
