import './recap.css';
import '@/components/stats/stats.css';
import HorizontalNav from '@/components/common/HorizontalNav';
import PageTitle from '@/components/common/PageTitle';
import RecapEvents from '@/components/recap/RecapEvents';
import RecapFastest from '@/components/recap/RecapFastest';
import RecapImprovement from '@/components/recap/RecapImprovement';
import RecapMonths from '@/components/recap/RecapMonths';
import NumberBlock from '@/components/stats/common/NumberBlock';
import StatSection from '@/components/stats/common/StatSection';
import {Button} from '@/components/ui/button';
import {Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle} from '@/components/ui/empty';
import {getRecap, getRecapYears} from '@/db/solves/stats/recap';
import {api} from '@/util/api';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {useMe} from '@/util/hooks/useMe';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import dayjs from 'dayjs';
import {
	CalendarCheck,
	Clock,
	Cube,
	Fire,
	Hash,
	Star,
	Sun,
	Sword,
	Timer,
	Trophy,
	Warning,
	WarningOctagon,
} from 'phosphor-react';
import React, {useMemo} from 'react';
import {Link, useLocation} from 'react-router-dom';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DETAIL_COLOR = '#6D7D90';

function getDuration(seconds: number) {
	const hours = Math.floor(seconds / 3600);
	const minutes = Math.floor((seconds % 3600) / 60);
	if (hours) {
		return `${hours.toLocaleString()}h ${minutes}m`;
	}
	return `${minutes}m ${Math.floor(seconds % 60)}s`;
}

function getHourLabel(hour: number) {
	return dayjs().hour(hour).format('h A');
}

function getPeakIndex(values: number[]) {
	return values.indexOf(Math.max(...values));
}

function plural(count: number, word: string) {
	return `${count.toLocaleString()} ${word}${count === 1 ? '' : 's'}`;
}

export default function Recap() {
	const me = useMe();
	const location = useLocation();
	const solveUpdate = useSolveDb();

	// eslint-disable-next-line react-hooks/exhaustive-deps
	const years = useMemo(() => getRecapYears(), [solveUpdate]);

	const currentYear = new Date().getFullYear();
	const requestedYear = Number(new URLSearchParams(location.search).get('year'));
	const year = years.includes(requestedYear) ? requestedYear : (years[0] ?? currentYear);

	// eslint-disable-next-line react-hooks/exhaustive-deps
	const recap = useMemo(() => getRecap(year), [year, solveUpdate]);

	const matches = api.stats.recap.useQuery({from: recap.start, to: recap.end}, {enabled: !!me});
	const played = matches.data?.matches_played ?? 0;
	const won = matches.data?.matches_won ?? 0;

	const inProgress = year === currentYear;
	const tabs = years.map((value) => ({
		id: String(value),
		value: String(value),
		link: `/recap?year=${value}`,
	}));

	if (!recap.solveCount) {
		return (
			<div className="stats-page">
				<PageTitle pageName={`${year} recap`} />
				<Empty>
					<EmptyHeader>
						<EmptyMedia>
							<Cube size={40} />
						</EmptyMedia>
						<EmptyTitle>Nothing to recap yet</EmptyTitle>
						<EmptyDescription>
							Time a few solves and your year in cubing will show up here.
						</EmptyDescription>
					</EmptyHeader>
					<Button asChild>
						<Link to="/">Start solving</Link>
					</Button>
				</Empty>
			</div>
		);
	}

	const topEvent = getEventTypeInfoById(recap.events[0].eventType);
	const peakWeekday = getPeakIndex(recap.weekdays);
	const peakHour = getPeakIndex(recap.hours);
	const dnfPercent = Math.round((recap.dnfCount / recap.solveCount) * 100);

	return (
		<div className="stats-page">
			<PageTitle
				pageName={`${year} recap`}
				description={
					inProgress
						? `Your year in cubing so far, through ${dayjs().format('MMMM D')}.`
						: 'Your year in cubing.'
				}
			>
				{tabs.length > 1 && (
					<div className="stats-toolbar">
						<HorizontalNav tabs={tabs} tabId={String(year)} />
					</div>
				)}
			</PageTitle>
			<div className="stats-dashboard">
				<section className="recap-hero" aria-label="Summary">
					<p className="recap-hero-year">{year}</p>
					<h2>
						You timed <strong>{plural(recap.solveCount, 'solve')}</strong> across{' '}
						<strong>{plural(recap.events.length, 'event')}</strong> and practiced on{' '}
						<strong>{plural(recap.daysPracticed, 'day')}</strong>.
					</h2>
					{topEvent && (
						<p>
							{topEvent.name} was your most practiced event
							{recap.pbCount > 0 &&
								`, and you broke your single PB ${plural(recap.pbCount, 'time')}`}
							.
						</p>
					)}
				</section>
				<div className="recap-highlights">
					<NumberBlock
						icon={<Hash weight="bold" />}
						title="Total solves"
						value={recap.solveCount}
						color="#54ACE4"
					/>
					<NumberBlock
						icon={<Timer weight="bold" />}
						title="Time spent solving"
						value={getDuration(recap.totalTime)}
						color="#23C586"
					/>
					<NumberBlock
						icon={<CalendarCheck weight="bold" />}
						title={`Days practiced · of ${recap.daysElapsed}`}
						value={recap.daysPracticed}
						color="#E8A33D"
					/>
					<NumberBlock
						icon={<Fire weight="bold" />}
						title="Longest streak"
						value={plural(recap.longestStreak, 'day')}
						color="#E47878"
					/>
				</div>
				<div className="stats-main-grid">
					<StatSection
						title="Month by month"
						description="Solves in each month"
						className="stats-panel"
					>
						<RecapMonths recap={recap} />
					</StatSection>
					<StatSection
						title="Most practiced events"
						description="Where your solves went"
						className="stats-panel"
					>
						<RecapEvents recap={recap} />
					</StatSection>
				</div>
				<RecapImprovement recap={recap} />
				<RecapFastest recap={recap} />
				<StatSection title="Habits" description="How and when you practiced">
					<div className="stats-details">
						<NumberBlock
							small
							icon={<Star weight="bold" />}
							title={`Busiest day · ${plural(recap.busiestDay?.count ?? 0, 'solve')}`}
							value={
								recap.busiestDay
									? dayjs(recap.busiestDay.date).format('MMM D')
									: '-'
							}
							color={DETAIL_COLOR}
						/>
						<NumberBlock
							small
							icon={<Sun weight="bold" />}
							title="Favorite weekday"
							value={WEEKDAYS[peakWeekday]}
							color={DETAIL_COLOR}
						/>
						<NumberBlock
							small
							icon={<Clock weight="bold" />}
							title="Peak hour"
							value={getHourLabel(peakHour)}
							color={DETAIL_COLOR}
						/>
						<NumberBlock
							small
							icon={<Hash weight="bold" />}
							title="Solves per practice day"
							value={Math.round(recap.solveCount / recap.daysPracticed)}
							color={DETAIL_COLOR}
						/>
						<NumberBlock
							small
							icon={<WarningOctagon weight="bold" />}
							title="DNFs"
							value={`${recap.dnfCount.toLocaleString()} (${dnfPercent}%)`}
							color={DETAIL_COLOR}
						/>
						<NumberBlock
							small
							icon={<Warning weight="bold" />}
							title="+2s"
							value={recap.plusTwoCount}
							color={DETAIL_COLOR}
						/>
					</div>
				</StatSection>
				{played > 0 && (
					<StatSection title="1v1" description={`Your matches in ${year}`}>
						<div className="recap-matches">
							<NumberBlock
								small
								icon={<Sword weight="bold" />}
								title="Matches played"
								value={played}
								color="#5A81B5"
							/>
							<NumberBlock
								small
								icon={<Trophy weight="bold" />}
								title="Matches won"
								value={won}
								color="#5A81B5"
							/>
							<NumberBlock
								small
								icon={<Trophy weight="bold" />}
								title="Win rate"
								value={`${Math.round((won / played) * 100)}%`}
								color="#5A81B5"
							/>
						</div>
					</StatSection>
				)}
			</div>
		</div>
	);
}
