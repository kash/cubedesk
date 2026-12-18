import type {Recap, RecapCommunity, RecapEvent} from '@/types/recap';
import type {RecapMatchStats} from '@/types/stats';
import {HeroNumber, HeroText, Reveal, ScrambleText, TiltCard} from '@/components/recap/fx/motion';
import {
	EventPodium,
	MonthTowers,
	RhythmClock,
	SpeedGain,
	StatCubes,
	YearCalendar,
} from '@/components/recap/fx/viz';
import {Button} from '@/components/ui/button';
import {cn} from '@/util/cn';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {getTimeString} from '@/util/time';
import dayjs from 'dayjs';
import {ShareNetwork} from 'phosphor-react';
import React, {CSSProperties, ReactNode} from 'react';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MAX_ROWS = 5;
const CARD_DELAY = {'--recap-fx-delay': '420ms'} as CSSProperties;

export interface SlideProps {
	recap: Recap;
	matches?: RecapMatchStats | null;
	community?: RecapCommunity | null;
	years: number[];
	owner?: string;
	cubeFromFastest: boolean;
	onYearChange: (year: number) => void;
	onReplay: () => void;
	onClose: () => void;
	onShare?: () => void;
}

function plural(count: number, word: string) {
	return `${count.toLocaleString()} ${word}${count === 1 ? '' : 's'}`;
}

function getDuration(seconds: number) {
	const hours = Math.floor(seconds / 3600);
	const minutes = Math.floor((seconds % 3600) / 60);
	if (hours) {
		return `${hours.toLocaleString()}h ${minutes}m`;
	}
	return `${minutes}m ${Math.floor(seconds % 60)}s`;
}

function getEventName(eventType: string) {
	return getEventTypeInfoById(eventType)?.name ?? eventType;
}

function getPeakIndex(values: number[]) {
	return values.indexOf(Math.max(...values));
}

function getChange(event: RecapEvent) {
	if (!event.startAvg || event.endAvg === null) {
		return 0;
	}
	return ((event.endAvg - event.startAvg) / event.startAvg) * 100;
}

function getImprovedEvents(recap: Recap) {
	return recap.events.filter((event) => event.startAvg !== null && event.endAvg !== null);
}

function Kicker({children}: {children: string}) {
	return (
		<p className="recap-kicker">
			<ScrambleText text={children} />
		</p>
	);
}

function Fact({index, value, label}: {index: number; value: ReactNode; label: string}) {
	return (
		<TiltCard index={index} className="recap-fact">
			<strong>{value}</strong>
			<span>{label}</span>
		</TiltCard>
	);
}

export function IntroSlide({recap, years, owner, onYearChange}: SlideProps) {
	return (
		<div className="recap-slide recap-slide-center">
			<Kicker>CubeDesk recap</Kicker>
			<h2>
				<HeroNumber
					value={recap.year}
					format={(value) => String(value)}
					className="recap-size-year"
					delay={150}
				/>
			</h2>
			<Reveal index={5} className="recap-lead">
				{owner ? `${owner}'s year in cubing.` : 'Your year in cubing.'} Every step you take
				solves the cube a little more.
			</Reveal>
			{years.length > 1 && (
				<Reveal index={7} className="recap-years">
					{years.map((year) => (
						<Button
							key={year}
							variant="ghost"
							size="sm"
							className={cn('recap-pill rounded-full', {
								'recap-pill-active': year === recap.year,
							})}
							onClick={() => onYearChange(year)}
						>
							{year}
						</Button>
					))}
				</Reveal>
			)}
		</div>
	);
}

export function SolvesSlide({recap, owner}: SlideProps) {
	return (
		<div className="recap-slide">
			<Kicker>{owner ? `${owner} showed up` : 'You showed up'}</Kicker>
			<h2>
				<HeroNumber value={recap.solveCount} className="recap-size-number" delay={120} />
			</h2>
			<Reveal index={4} className="recap-lead">
				{recap.solveCount === 1 ? 'solve' : 'solves'} timed in {recap.year}
			</Reveal>
			<StatCubes
				className="recap-chart recap-chart-narrow"
				items={[
					{label: 'Time solving', value: getDuration(recap.totalTime)},
					{
						label: recap.events.length === 1 ? 'Event' : 'Events',
						value: String(recap.events.length),
					},
					{
						label: 'Per practice day',
						value: String(Math.round(recap.solveCount / recap.daysPracticed)),
					},
				]}
			/>
		</div>
	);
}

export function DaysSlide({recap}: SlideProps) {
	return (
		<div className="recap-slide">
			<Kicker>Consistency</Kicker>
			<h2>
				<HeroNumber value={recap.daysPracticed} className="recap-size-number" delay={120} />
			</h2>
			<Reveal index={3} className="recap-lead">
				{recap.daysPracticed === 1 ? 'day' : 'days'} practiced out of {recap.daysElapsed},
				with a longest streak of {plural(recap.longestStreak, 'day')}
			</Reveal>
			<YearCalendar
				className="recap-chart"
				days={recap.days}
				offset={new Date(recap.year, 0, 1).getDay()}
			/>
		</div>
	);
}

export function MonthsSlide({recap, owner}: SlideProps) {
	const peak = Math.max(1, ...recap.months);
	const peakMonth = Math.max(0, recap.months.indexOf(peak));

	return (
		<div className="recap-slide">
			<Kicker>{owner ? 'Busiest month' : 'Your busiest month'}</Kicker>
			<h2>
				<HeroText
					text={dayjs().month(peakMonth).format('MMMM')}
					className="recap-size-title"
					delay={120}
				/>
			</h2>
			<Reveal index={4} className="recap-lead">
				{plural(peak, 'solve')} in a single month
			</Reveal>
			<MonthTowers
				className="recap-chart"
				values={recap.months}
				labels={recap.months.map((_, month) => dayjs().month(month).format('MMM'))}
				highlight={peakMonth}
			/>
		</div>
	);
}

export function EventsSlide({recap, owner}: SlideProps) {
	const top = recap.events[0];

	return (
		<div className="recap-slide">
			<Kicker>{owner ? 'Main event' : 'Your main event'}</Kicker>
			<h2>
				<HeroText
					text={getEventName(top.eventType)}
					className="recap-size-title"
					delay={120}
				/>
			</h2>
			<Reveal index={3} className="recap-lead">
				{Math.round((top.solveCount / recap.solveCount) * 100)}% of{' '}
				{owner ? 'their' : 'your'} solves
			</Reveal>
			<EventPodium
				className="recap-chart"
				items={recap.events.slice(0, MAX_ROWS).map((event) => ({
					name: getEventName(event.eventType),
					count: event.solveCount,
				}))}
			/>
		</div>
	);
}

export function hasProgress(recap: Recap) {
	return getImprovedEvents(recap).length > 0;
}

export function ProgressSlide({recap, owner}: SlideProps) {
	const events = getImprovedEvents(recap).slice(0, MAX_ROWS);
	const best = [...events].sort((a, b) => getChange(a) - getChange(b))[0];
	const bestChange = getChange(best);
	const faster = bestChange <= -0.05;

	return (
		<div className="recap-slide">
			<Kicker>
				{faster ? `${owner ?? 'You'} got faster` : owner ? 'Progress' : 'Your progress'}
			</Kicker>
			<h2>
				{faster ? (
					<HeroNumber
						value={Math.round(Math.abs(bestChange))}
						suffix="%"
						className="recap-size-number"
						delay={120}
					/>
				) : (
					<HeroText text="Steady" className="recap-size-title" delay={120} />
				)}
			</h2>
			<Reveal index={3} className="recap-lead">
				{faster
					? `faster at ${getEventName(best.eventType)}, first solves of the year against the latest`
					: 'Averages held their ground this year'}
			</Reveal>
			<SpeedGain
				className="recap-chart"
				items={events.map((event) => ({
					name: getEventName(event.eventType),
					from: event.startAvg ?? 0,
					to: event.endAvg ?? 0,
					fromLabel: getTimeString(event.startAvg),
					toLabel: getTimeString(event.endAvg),
				}))}
			/>
		</div>
	);
}

export function hasFastest(recap: Recap) {
	return recap.events.some((event) => event.best);
}

export function FastestSlide({recap, cubeFromFastest}: SlideProps) {
	const events = recap.events.filter((event) => event.best).slice(0, MAX_ROWS);
	const [top, ...rest] = events;
	const solve = top.best;

	return (
		<div className="recap-slide">
			<Kicker>{`Fastest ${getEventName(top.eventType)} solve`}</Kicker>
			<h2>
				<HeroNumber
					value={solve?.time ?? 0}
					format={(value) => getTimeString(value)}
					className="recap-size-number"
					delay={120}
				/>
			</h2>
			<Reveal index={4} className="recap-lead">
				set on {dayjs(solve?.started_at).format('MMMM D')}
				{recap.pbCount > 0 && `, one of ${plural(recap.pbCount, 'single PB')} this year`}
			</Reveal>
			{cubeFromFastest && (
				<Reveal index={5} className="recap-note">
					The cube beside you started this recap in that solve&apos;s scramble.
				</Reveal>
			)}
			{rest.length > 0 && (
				<div className="recap-facts" style={CARD_DELAY}>
					{rest.map((event, index) => (
						<Fact
							key={event.eventType}
							index={index}
							value={getTimeString(event.best?.time)}
							label={getEventName(event.eventType)}
						/>
					))}
				</div>
			)}
		</div>
	);
}

export function HabitsSlide({recap, owner}: SlideProps) {
	const weekday = getPeakIndex(recap.weekdays);
	const hour = getPeakIndex(recap.hours);

	return (
		<div className="recap-slide">
			<Kicker>{owner ? 'Practice rhythm' : 'Your rhythm'}</Kicker>
			<h2>
				<HeroText
					text={`${WEEKDAYS[weekday]}s, ${dayjs().hour(hour).format('h A')}`}
					className="recap-size-title recap-size-long"
					delay={120}
				/>
			</h2>
			<Reveal index={4} className="recap-lead">
				{owner ? 'Their' : 'Your'} favorite day and hour to practice
			</Reveal>
			<RhythmClock className="recap-chart" weekdays={recap.weekdays} hours={recap.hours} />
		</div>
	);
}

export function MatchesSlide({recap, matches, owner}: SlideProps) {
	const played = matches?.matches_played ?? 0;
	const won = matches?.matches_won ?? 0;
	const lost = matches?.matches_lost ?? 0;
	const streak = matches?.best_win_streak ?? 0;
	const elo = matches?.elo_change;
	const rival = matches?.rival;
	const decided = Math.max(1, won + lost);

	return (
		<div className="recap-slide">
			<Kicker>Head to head</Kicker>
			<h2>
				<HeroNumber
					value={Math.round((won / Math.max(1, played)) * 100)}
					suffix="%"
					className="recap-size-number"
					delay={120}
				/>
			</h2>
			<Reveal index={3} className="recap-lead">
				win rate across {played.toLocaleString()} 1v1 {played === 1 ? 'match' : 'matches'}{' '}
				in {recap.year}
			</Reveal>
			<Reveal index={4} className="recap-record">
				<span className="recap-record-bar" aria-hidden="true">
					<i style={{flexGrow: won / decided}} />
					<i style={{flexGrow: lost / decided}} />
				</span>
				<span className="recap-record-labels">
					<span>{plural(won, 'win')}</span>
					<span>{lost === 1 ? '1 loss' : `${lost.toLocaleString()} losses`}</span>
				</span>
			</Reveal>
			<div className="recap-facts" style={CARD_DELAY}>
				{streak > 1 && <Fact index={0} value={streak} label="best win streak" />}
				{typeof elo === 'number' && (
					<Fact
						index={1}
						value={`${elo > 0 ? '+' : elo < 0 ? '−' : ''}${Math.abs(elo).toLocaleString()}`}
						label="ELO this year"
					/>
				)}
				{rival && (
					<Fact
						index={2}
						value={`${rival.won}–${rival.played - rival.won}`}
						label={`${owner ? 'vs their' : 'vs your'} rival ${rival.username}`}
					/>
				)}
			</div>
		</div>
	);
}

const CROWD_SIZE = 100;

export function CommunitySlide({recap, community, owner}: SlideProps) {
	const ahead = Math.max(community?.solvesAhead ?? 0, community?.daysAhead ?? 0);
	const bySolves = (community?.solvesAhead ?? 0) >= (community?.daysAhead ?? 0);
	const top = Math.max(1, 100 - ahead);
	const leading = ahead >= 50;
	const cubers = community?.cubers ?? 0;
	const totalSolves = community?.totalSolves ?? 0;
	const lit = Math.min(CROWD_SIZE - 1, ahead);

	return (
		<div className="recap-slide">
			<Kicker>{`Among ${cubers.toLocaleString()} cubers`}</Kicker>
			<h2>
				{leading ? (
					<HeroText text={`Top ${top}%`} className="recap-size-title" delay={120} />
				) : (
					<HeroText text="In the mix" className="recap-size-title" delay={120} />
				)}
			</h2>
			<Reveal index={3} className="recap-lead">
				{owner ?? 'You'} {bySolves ? 'timed more solves' : 'practiced on more days'} than{' '}
				{ahead}% of CubeDesk cubers in {recap.year}
			</Reveal>
			<div className="recap-crowd" aria-hidden="true">
				{Array.from({length: CROWD_SIZE}, (_, index) => (
					<i
						key={index}
						className={cn('recap-crowd-cube', {
							'recap-crowd-passed': index < lit,
							'recap-crowd-you': index === lit,
						})}
						style={{'--recap-crowd-index': index} as CSSProperties}
					/>
				))}
			</div>
			<div className="recap-facts" style={CARD_DELAY}>
				<Fact
					index={0}
					value={`${community?.solvesAhead ?? 0}%`}
					label="timed fewer solves"
				/>
				<Fact
					index={1}
					value={`${community?.daysAhead ?? 0}%`}
					label="practiced fewer days"
				/>
				<Fact index={2} value={totalSolves.toLocaleString()} label="community solves" />
			</div>
		</div>
	);
}

export function SummarySlide({recap, owner, onReplay, onClose, onShare}: SlideProps) {
	const top = recap.events[0];
	const best = top.best;
	const tiles = [
		{label: 'Solves', value: recap.solveCount.toLocaleString()},
		{label: 'Time solving', value: getDuration(recap.totalTime)},
		{label: 'Days practiced', value: recap.daysPracticed.toLocaleString()},
		{label: 'Longest streak', value: plural(recap.longestStreak, 'day')},
		{label: 'Top event', value: getEventName(top.eventType)},
		{
			label: best ? `Fastest ${getEventName(top.eventType)}` : 'Single PBs',
			value: best ? getTimeString(best.time) : recap.pbCount.toLocaleString(),
		},
	];

	return (
		<div className="recap-slide recap-slide-center">
			<Kicker>{`Solved. That was ${owner ? `${owner}'s` : 'your'} ${recap.year}`}</Kicker>
			<h2>
				<HeroText text="Keep cubing" className="recap-size-closing" delay={120} />
			</h2>
			<div className="recap-summary" style={CARD_DELAY}>
				{tiles.map((tile, index) => (
					<Fact key={tile.label} index={index} value={tile.value} label={tile.label} />
				))}
			</div>
			<Reveal index={12} className="recap-actions">
				<Button variant="ghost" className="recap-pill rounded-full" onClick={onReplay}>
					Replay
				</Button>
				{onShare && (
					<Button variant="ghost" className="recap-pill rounded-full" onClick={onShare}>
						<ShareNetwork weight="bold" />
						Share
					</Button>
				)}
				<Button className="recap-pill recap-pill-active rounded-full" onClick={onClose}>
					{owner ? 'Open CubeDesk' : 'Done'}
				</Button>
			</Reveal>
		</div>
	);
}
