import '@/components/recap/recap-link.css';
import AllStatsCommunity from '@/components/stats/all/AllStatsCommunity';
import AllStatsFeatured from '@/components/stats/all/AllStatsFeatured';
import ActivityChart from '@/components/stats/common/ActivityChart';
import EventDistribution from '@/components/stats/common/EventDistribution';
import StatModule from '@/components/stats/common/StatModule';
import StatSection from '@/components/stats/common/StatSection';
import SubStats from '@/components/stats/common/SubStats';
import {useStatsContext} from '@/components/stats/Stats';
import {Button} from '@/components/ui/button';
import {getRecapYears} from '@/db/solves/stats/recap';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {ArrowRight} from 'phosphor-react';
import React, {lazy, Suspense, useMemo, useState} from 'react';

const RECAP_QUERY_PARAM = 'recap';
const RecapDialog = lazy(() => import('@/components/recap/RecapDialog'));

export default function AllStats() {
	const {filterOptions} = useStatsContext();
	const solveUpdate = useSolveDb();
	// eslint-disable-next-line react-hooks/exhaustive-deps
	const recapYears = useMemo(() => getRecapYears(), [solveUpdate]);
	const [recapOpen, setRecapOpen] = useState(() =>
		new URLSearchParams(window.location.search).has(RECAP_QUERY_PARAM),
	);

	return (
		<div className="stats-dashboard">
			{recapYears.length > 0 && (
				<>
					<Button
						variant="ghost"
						className="recap-link h-auto"
						onClick={() => setRecapOpen(true)}
					>
						<div>
							<strong>Your {recapYears[0]} recap</strong>
							<span>Relive your year in cubing, one highlight at a time</span>
						</div>
						<ArrowRight weight="bold" />
					</Button>
					{recapOpen && (
						<Suspense fallback={null}>
							<RecapDialog years={recapYears} open onOpenChange={setRecapOpen} />
						</Suspense>
					)}
				</>
			)}
			<AllStatsFeatured />
			<div className="stats-main-grid">
				<StatSection
					title="Solving activity"
					description="Your daily solves · Last 30 days"
					className="stats-panel"
				>
					<StatModule className="stats-chart">
						<ActivityChart filterOptions={filterOptions} days={30} />
					</StatModule>
				</StatSection>
				<StatSection
					title="Event breakdown"
					description="Where you spend your solves"
					className="stats-panel"
				>
					<EventDistribution />
				</StatSection>
			</div>
			<StatSection
				title="The details"
				description="Habits, milestones, and everything in between"
			>
				<SubStats />
			</StatSection>
			<StatSection title="Community" description="Your results beyond the timer">
				<AllStatsCommunity />
			</StatSection>
		</div>
	);
}
