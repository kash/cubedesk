import type {SharedSolve} from '@/components/solve-page/solve-data';
import Avatar from '@/components/common/avatar/Avatar';
import {useReplay} from '@/components/solve-info/replay/replay';
import SolveReplay from '@/components/solve-info/replay/SolveReplay';
import ScrambleInfo from '@/components/solve-info/ScrambleInfo';
import SolutionInfo from '@/components/solve-info/SolutionInfo';
import StatsInfo from '@/components/solve-info/stats-info/StatsInfo';
import {Badge} from '@/components/ui/badge';
import {SolveSummary} from '@/types/solve';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {getFullFormattedDate} from '@/util/dates';
import {useSettings} from '@/util/hooks/useSettings';
import {getTimeString} from '@/util/time';
import {Bluetooth, Cube} from 'phosphor-react';
import React from 'react';

interface Props {
	solve: SolveSummary;
	user?: React.ComponentProps<typeof Avatar>['user'];
	analysis?: SharedSolve['analysis'];
}

export default function SharedSolveInfo({solve, user, analysis}: Props) {
	const timerFontFamily = useSettings('timer_font_family');
	const smartSolve = analysis && {...analysis, time: solve.time};
	const replay = useReplay(solve.event_type, solve.scramble, analysis?.smart_turns);
	const sections = [
		...(replay
			? [
					{
						id: 'replay',
						title: 'Replay',
						body: (
							<SolveReplay
								replay={replay}
								solverMoves={analysis?.smart_stats?.moves}
								orientation={analysis?.smart_stats?.orientation}
							/>
						),
					},
				]
			: []),
		{id: 'scramble', title: 'Scramble', body: <ScrambleInfo solve={solve} fullPage />},
		...(smartSolve
			? [
					{id: 'solution', title: 'Solution', body: <SolutionInfo solve={smartSolve} />},
					{id: 'stats', title: 'Stats', body: <StatsInfo solve={smartSolve} />},
				]
			: []),
	];

	return (
		<div className="flex flex-col">
			<div className="border-button flex flex-col items-center gap-6 border-b-2 pb-8 lg:flex-row lg:gap-12">
				<h2
					className="text-text m-0 text-[4.3rem] leading-none font-medium lg:text-[6rem]"
					style={{fontFamily: timerFontFamily + ', monospace'}}
				>
					{getTimeString(solve.time)}
				</h2>
				<div className="flex flex-col items-center gap-3 lg:items-start">
					{user && <Avatar small user={user} hideBadges />}
					<div className="flex flex-row flex-wrap items-center justify-center gap-2.5">
						{smartSolve && (
							<Badge size="button" variant="info" title="Smart cube">
								<Bluetooth />
							</Badge>
						)}
						<Badge variant="secondary" size="button">
							{getEventTypeInfoById(solve.event_type)?.name ?? solve.event_type}
							<Cube weight="bold" />
						</Badge>
						{solve.plus_two && (
							<Badge size="button" variant="warning">
								+2
							</Badge>
						)}
						{solve.dnf && (
							<Badge size="button" variant="destructive">
								DNF
							</Badge>
						)}
					</div>
					{solve.ended_at != null && (
						<span className="text-text/60 text-sm">
							{getFullFormattedDate(new Date(solve.ended_at))}
						</span>
					)}
				</div>
			</div>
			{sections.map((section) => (
				<section
					key={section.id}
					className="border-button flex flex-col gap-5 border-b-2 py-8 last:border-b-0 last:pb-0"
				>
					<h3 className="text-text m-0 text-lg font-semibold">{section.title}</h3>
					{section.body}
				</section>
			))}
		</div>
	);
}
