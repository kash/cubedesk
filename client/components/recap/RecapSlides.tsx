import type {Recap, RecapCommunity, RecapEvent} from '@/types/recap';
import type {RecapMatchStats} from '@/types/stats';
import {Bars, MONTHS, PracticeCalendar} from '@/components/recap/RecapCharts';
import {Button} from '@/components/ui/button';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {getTimeString} from '@/util/time';
import dayjs from 'dayjs';
import {ArrowRight, ShareNetwork} from 'phosphor-react';
import React, {ReactNode} from 'react';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MAX_ROWS = 5;

export interface SlideProps {
	recap: Recap;
	matches?: RecapMatchStats | null;
	community?: RecapCommunity | null;
	owner?: string;
	onReplay: () => void;
	onChallenge: () => void;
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

function Fact({value, label}: {value: ReactNode; label: string}) {
	return (
		<div className="recap-fact">
			<strong>{value}</strong>
			<span>{label}</span>
		</div>
	);
}

export function SolvesSlide({recap, owner}: SlideProps) {
	return (
		<div className="recap-slide">
			<p className="recap-kicker">
				{owner ? `${owner}'s` : 'Your'} {recap.year} recap
			</p>
			<h2 className={recap.solveCount >= 1000000 ? undefined : 'recap-size-number'}>
				{recap.solveCount.toLocaleString()}
			</h2>
			<p className="recap-lead">
				{recap.solveCount === 1 ? 'solve' : 'solves'} across{' '}
				{plural(recap.events.length, 'event')}
			</p>
			<div className="recap-facts">
				<Fact value={getDuration(recap.totalTime)} label="Time solving" />
				<Fact value={recap.daysPracticed} label="Days practiced" />
				<Fact
					value={Math.round(recap.solveCount / recap.daysPracticed).toLocaleString()}
					label="Solves per practice day"
				/>
			</div>
		</div>
	);
}

export function DaysSlide({recap}: SlideProps) {
	return (
		<div className="recap-slide">
			<p className="recap-kicker">Practice days</p>
			<h2>
				{recap.daysPracticed} of {recap.daysElapsed}
			</h2>
			<p className="recap-lead">Longest streak of {plural(recap.longestStreak, 'day')}</p>
			<PracticeCalendar recap={recap} />
		</div>
	);
}

export function MonthsSlide({recap}: SlideProps) {
	const peak = getPeakIndex(recap.months);

	return (
		<div className="recap-slide">
			<p className="recap-kicker">Busiest month</p>
			<h2>{MONTHS[peak]}</h2>
			<p className="recap-lead">{plural(recap.months[peak], 'solve')}</p>
			<Bars
				label="Solves by month"
				values={recap.months}
				labels={MONTHS.map((month) => month.slice(0, 3))}
				showCounts
			/>
		</div>
	);
}

export function EventsSlide({recap}: SlideProps) {
	const top = recap.events[0];

	return (
		<div className="recap-slide">
			<p className="recap-kicker">Most practiced event</p>
			<h2>{getEventName(top.eventType)}</h2>
			<p className="recap-lead">
				{Math.round((top.solveCount / recap.solveCount) * 100)}% of all solves
			</p>
			<div className="recap-events">
				{recap.events.slice(0, MAX_ROWS).map((event) => (
					<div className="recap-event" key={event.eventType}>
						<span>{getEventName(event.eventType)}</span>
						<div>
							<div style={{width: `${(event.solveCount / top.solveCount) * 100}%`}} />
						</div>
						<span>{event.solveCount.toLocaleString()}</span>
					</div>
				))}
			</div>
		</div>
	);
}

export function hasProgress(recap: Recap) {
	return getImprovedEvents(recap).length > 0;
}

export function ProgressSlide({recap}: SlideProps) {
	const events = getImprovedEvents(recap).slice(0, MAX_ROWS);
	const best = [...events].sort((a, b) => getChange(a) - getChange(b))[0];
	const change = getChange(best);

	return (
		<div className="recap-slide">
			<p className="recap-kicker">Average times</p>
			<h2>{getEventName(best.eventType)}</h2>
			<p className="recap-lead">
				{Math.abs(change) < 0.05
					? 'No change'
					: `${Math.abs(change).toFixed(1)}% ${change < 0 ? 'faster' : 'slower'}`}{' '}
				from the first {best.sampleSize} solves to the last {best.sampleSize}
			</p>
			<table className="recap-times">
				<thead>
					<tr>
						<th>Event</th>
						<th>First avg</th>
						<th>Last avg</th>
						<th>Change</th>
					</tr>
				</thead>
				<tbody>
					{events.map((event) => (
						<tr key={event.eventType}>
							<th scope="row">{getEventName(event.eventType)}</th>
							<td>{getTimeString(event.startAvg)}</td>
							<td>{getTimeString(event.endAvg)}</td>
							<td>{getChange(event).toFixed(1)}%</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}

export function hasFastest(recap: Recap) {
	return recap.events.some((event) => event.best);
}

export function FastestSlide({recap}: SlideProps) {
	const [top, ...rest] = recap.events.filter((event) => event.best).slice(0, MAX_ROWS);
	const solve = top.best;

	return (
		<div className="recap-slide">
			<p className="recap-kicker">Fastest {getEventName(top.eventType)} solve</p>
			<h2 className={(solve?.time ?? 0) >= 600 ? undefined : 'recap-size-number'}>
				{getTimeString(solve?.time)}
			</h2>
			<p className="recap-lead">
				{dayjs(solve?.started_at).format('MMMM D')}
				{recap.pbCount > 0 && ` · ${plural(recap.pbCount, 'single PB')} this year`}
			</p>
			{rest.length > 0 && (
				<div className="recap-facts">
					{rest.map((event) => (
						<Fact
							key={event.eventType}
							value={getTimeString(event.best?.time)}
							label={getEventName(event.eventType)}
						/>
					))}
				</div>
			)}
		</div>
	);
}

export function HabitsSlide({recap}: SlideProps) {
	const weekday = getPeakIndex(recap.weekdays);
	const hour = getPeakIndex(recap.hours);
	const hours = recap.hours.map((_, i) => dayjs().hour(i).format('h A'));

	return (
		<div className="recap-slide">
			<p className="recap-kicker">Peak practice times</p>
			<h2 className="recap-size-long">
				{WEEKDAYS[weekday]}s <span className="whitespace-nowrap">· {hours[hour]}</span>
			</h2>
			<div className="recap-habits">
				<Bars
					label="Solves by weekday"
					values={recap.weekdays}
					labels={WEEKDAYS.map((day) => day.slice(0, 3))}
				/>
				<Bars label="Solves by hour" values={recap.hours} labels={hours} labelStep={6} />
			</div>
		</div>
	);
}

export function MatchesSlide({recap, matches}: SlideProps) {
	const played = matches?.matches_played ?? 0;
	const won = matches?.matches_won ?? 0;
	const lost = matches?.matches_lost ?? 0;
	const streak = matches?.best_win_streak ?? 0;
	const elo = matches?.elo_change;
	const rival = matches?.rival;

	return (
		<div className="recap-slide">
			<p className="recap-kicker">Head to head</p>
			<h2 className="recap-size-number">{Math.round((won / Math.max(1, played)) * 100)}%</h2>
			<p className="recap-lead">
				win rate across {played.toLocaleString()} 1v1 {played === 1 ? 'match' : 'matches'}{' '}
				in {recap.year}
			</p>
			<div className="recap-record">
				<div className="recap-record-bar" aria-hidden="true">
					<div style={{width: `${(won / Math.max(1, won + lost)) * 100}%`}} />
				</div>
				<span>{plural(won, 'win')}</span>
				<span>{lost === 1 ? '1 loss' : `${lost.toLocaleString()} losses`}</span>
			</div>
			{(streak > 1 || typeof elo === 'number' || rival) && (
				<div className="recap-facts">
					{streak > 1 && <Fact value={streak} label="Best win streak" />}
					{typeof elo === 'number' && (
						<Fact
							value={elo.toLocaleString(undefined, {signDisplay: 'exceptZero'})}
							label="ELO this year"
						/>
					)}
					{rival && (
						<Fact
							value={`${rival.won}–${rival.played - rival.won}`}
							label={`Against ${rival.username}`}
						/>
					)}
				</div>
			)}
		</div>
	);
}

export function CommunitySlide({recap, community, owner}: SlideProps) {
	if (!community) {
		return null;
	}
	const {cubers, totalSolves, solvesAhead, daysAhead} = community;
	const ahead = Math.max(solvesAhead, daysAhead);

	return (
		<div className="recap-slide">
			<p className="recap-kicker">Among {cubers.toLocaleString()} CubeDesk cubers</p>
			<h2>{ahead >= 50 ? `Top ${Math.max(1, 100 - ahead)}%` : 'Community'}</h2>
			<p className="recap-lead">
				{owner ?? 'You'}{' '}
				{solvesAhead >= daysAhead ? 'timed more solves' : 'practiced on more days'} than{' '}
				{ahead}% of cubers in {recap.year}
			</p>
			<div className="recap-facts">
				<Fact value={`${solvesAhead}%`} label="Timed fewer solves" />
				<Fact value={`${daysAhead}%`} label="Practiced fewer days" />
				<Fact value={totalSolves.toLocaleString()} label="Community solves" />
			</div>
		</div>
	);
}

export function SummarySlide({recap, owner, onReplay, onShare, onChallenge}: SlideProps) {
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
		<div className="recap-slide">
			<p className="recap-kicker">{owner ? `${owner}'s` : 'Your'} CubeDesk recap</p>
			<h2 className="recap-size-long">{recap.year} in review</h2>
			<div className="recap-summary">
				{tiles.map((tile) => (
					<Fact key={tile.label} value={tile.value} label={tile.label} />
				))}
			</div>
			<div className="recap-actions">
				<Button variant="ghost" className="recap-pill rounded-full" onClick={onReplay}>
					Replay
				</Button>
				{onShare && (
					<Button variant="ghost" className="recap-pill rounded-full" onClick={onShare}>
						<ShareNetwork weight="bold" />
						Share
					</Button>
				)}
				<Button className="recap-pill recap-pill-active rounded-full" onClick={onChallenge}>
					Your turn <ArrowRight />
				</Button>
			</div>
		</div>
	);
}
