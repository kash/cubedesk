import type {RecapMatchStats} from '@/types/stats';
import ScrambleVisual, {hasScrambleVisual} from '@/components/modules/scramble/ScrambleVisual';
import {useCountUp} from '@/components/recap/useCountUp';
import {Button} from '@/components/ui/button';
import {Recap, RecapEvent} from '@/db/solves/stats/recap';
import {cn} from '@/util/cn';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {getTimeString} from '@/util/time';
import dayjs from 'dayjs';
import {ArrowRight} from 'phosphor-react';
import React, {CSSProperties, ReactNode} from 'react';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const STICKERS = ['#ffffff', '#ffd500', '#ff5a4f', '#ff9f43', '#2ee59d', '#4da3ff'];
const INTRO_STICKERS = [4, 0, 2, 1, 5, 3, 2, 4, 0];
const MAX_ROWS = 5;

export interface SlideProps {
	recap: Recap;
	matches?: RecapMatchStats;
	years: number[];
	onYearChange: (year: number) => void;
	onReplay: () => void;
	onClose: () => void;
}

function step(index: number): CSSProperties {
	return {'--i': index} as CSSProperties;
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

function Kicker({children}: {children: ReactNode}) {
	return (
		<p className="recap-kicker recap-rise" style={step(0)}>
			{children}
		</p>
	);
}

function CountUp({value}: {value: number}) {
	return <>{Math.round(useCountUp(value)).toLocaleString()}</>;
}

export function IntroSlide({recap, years, onYearChange}: SlideProps) {
	return (
		<div className="recap-slide recap-slide-center">
			<div className="recap-cube" aria-hidden="true">
				{INTRO_STICKERS.map((color, index) => (
					<span key={index} style={{...step(index), background: STICKERS[color]}} />
				))}
			</div>
			<p className="recap-kicker recap-rise" style={step(8)}>
				CubeDesk recap
			</p>
			<h2 className="recap-year" aria-label={String(recap.year)}>
				{String(recap.year)
					.split('')
					.map((digit, index) => (
						<span key={index} style={step(index + 9)} aria-hidden="true">
							{digit}
						</span>
					))}
			</h2>
			<p className="recap-lead recap-rise" style={step(14)}>
				Your year in cubing
			</p>
			{years.length > 1 && (
				<div className="recap-years recap-rise" style={step(16)}>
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
				</div>
			)}
		</div>
	);
}

export function SolvesSlide({recap}: SlideProps) {
	return (
		<div className="recap-slide">
			<Kicker>You showed up</Kicker>
			<h2 className="recap-number recap-pop" style={step(1)}>
				<CountUp value={recap.solveCount} />
			</h2>
			<p className="recap-lead recap-rise" style={step(3)}>
				{recap.solveCount === 1 ? 'solve' : 'solves'} timed in {recap.year}
			</p>
			<div className="recap-facts">
				<div className="recap-fact recap-rise" style={step(6)}>
					<strong>{getDuration(recap.totalTime)}</strong>
					<span>of pure solving</span>
				</div>
				<div className="recap-fact recap-rise" style={step(7)}>
					<strong>{recap.events.length}</strong>
					<span>{recap.events.length === 1 ? 'event' : 'events'}</span>
				</div>
				<div className="recap-fact recap-rise" style={step(8)}>
					<strong>{Math.round(recap.solveCount / recap.daysPracticed)}</strong>
					<span>solves per practice day</span>
				</div>
			</div>
		</div>
	);
}

export function DaysSlide({recap}: SlideProps) {
	const peak = Math.max(1, ...recap.days);
	const offset = new Date(recap.year, 0, 1).getDay();

	return (
		<div className="recap-slide">
			<Kicker>Consistency</Kicker>
			<h2 className="recap-number recap-pop" style={step(1)}>
				<CountUp value={recap.daysPracticed} />
			</h2>
			<p className="recap-lead recap-rise" style={step(3)}>
				{recap.daysPracticed === 1 ? 'day' : 'days'} practiced out of {recap.daysElapsed}
			</p>
			<div
				className="recap-heatmap"
				role="img"
				aria-label={`Practice calendar: ${recap.daysPracticed} days with solves`}
			>
				{Array.from({length: offset}, (_, index) => (
					<span key={`pad-${index}`} className="recap-heatmap-pad" />
				))}
				{recap.days.map((count, day) => (
					<span
						key={day}
						data-level={count ? Math.ceil((count / peak) * 4) : 0}
						style={{'--c': Math.floor((day + offset) / 7)} as CSSProperties}
					/>
				))}
			</div>
			<div className="recap-facts">
				<div className="recap-fact recap-rise" style={step(14)}>
					<strong>{plural(recap.longestStreak, 'day')}</strong>
					<span>longest streak</span>
				</div>
				{recap.busiestDay && (
					<div className="recap-fact recap-rise" style={step(15)}>
						<strong>{dayjs(recap.busiestDay.date).format('MMM D')}</strong>
						<span>busiest day, {plural(recap.busiestDay.count, 'solve')}</span>
					</div>
				)}
			</div>
		</div>
	);
}

export function MonthsSlide({recap}: SlideProps) {
	const peak = Math.max(1, ...recap.months);
	const peakMonth = recap.months.indexOf(peak);

	return (
		<div className="recap-slide">
			<Kicker>Your busiest month</Kicker>
			<h2 className="recap-title recap-pop" style={step(1)}>
				{dayjs().month(Math.max(0, peakMonth)).format('MMMM')}
			</h2>
			<p className="recap-lead recap-rise" style={step(3)}>
				{plural(peak, 'solve')} in a single month
			</p>
			<ol className="recap-bars">
				{recap.months.map((count, month) => (
					<li key={month} className={cn({'recap-bars-peak': month === peakMonth})}>
						<span className="recap-bars-track">
							<span
								style={{
									...step(month),
									height: `${Math.max(1.5, (count / peak) * 100)}%`,
								}}
							/>
						</span>
						<small>{dayjs().month(month).format('MMM')}</small>
					</li>
				))}
			</ol>
		</div>
	);
}

export function EventsSlide({recap}: SlideProps) {
	const events = recap.events.slice(0, MAX_ROWS);
	const top = events[0];

	return (
		<div className="recap-slide">
			<Kicker>Your main event</Kicker>
			<h2 className="recap-title recap-pop" style={step(1)}>
				{getEventName(top.eventType)}
			</h2>
			<p className="recap-lead recap-rise" style={step(3)}>
				{Math.round((top.solveCount / recap.solveCount) * 100)}% of your solves
			</p>
			<ol className="recap-rows">
				{events.map((event, index) => (
					<li key={event.eventType} className="recap-rise" style={step(index + 5)}>
						<span className="recap-rows-rank">{index + 1}</span>
						<div className="recap-rows-body">
							<div className="recap-rows-label">
								<span>{getEventName(event.eventType)}</span>
								<strong>{event.solveCount.toLocaleString()}</strong>
							</div>
							<div className="recap-rows-track">
								<span
									style={{
										...step(index + 5),
										width: `${Math.max(1.5, (event.solveCount / top.solveCount) * 100)}%`,
										background: STICKERS[(index + 4) % STICKERS.length],
									}}
								/>
							</div>
						</div>
					</li>
				))}
			</ol>
		</div>
	);
}

export function hasProgress(recap: Recap) {
	return getImprovedEvents(recap).length > 0;
}

export function ProgressSlide({recap}: SlideProps) {
	const events = getImprovedEvents(recap).slice(0, MAX_ROWS);
	const best = [...events].sort((a, b) => getChange(a) - getChange(b))[0];
	const bestChange = getChange(best);
	const faster = bestChange <= -0.05;

	return (
		<div className="recap-slide">
			<Kicker>{faster ? 'You got faster' : 'Your progress'}</Kicker>
			<h2 className="recap-number recap-pop" style={step(1)}>
				{faster ? (
					<>
						<CountUp value={Math.round(Math.abs(bestChange))} />%
					</>
				) : (
					'Steady'
				)}
			</h2>
			<p className="recap-lead recap-rise" style={step(3)}>
				{faster
					? `faster at ${getEventName(best.eventType)} than when the year began`
					: 'Your averages held their ground this year'}
			</p>
			<ul className="recap-progress">
				{events.map((event, index) => {
					const change = getChange(event);
					return (
						<li key={event.eventType} className="recap-rise" style={step(index + 5)}>
							<span className="recap-progress-name">
								{getEventName(event.eventType)}
							</span>
							<span className="recap-progress-times">
								{getTimeString(event.startAvg)}
								<ArrowRight weight="bold" aria-label="to" />
								<strong>{getTimeString(event.endAvg)}</strong>
							</span>
							<span
								className={cn('recap-progress-change', {
									'recap-progress-faster': change <= -0.05,
								})}
							>
								{change <= -0.05 ? '−' : change >= 0.05 ? '+' : ''}
								{Math.abs(change).toFixed(1)}%
							</span>
						</li>
					);
				})}
			</ul>
			<p className="recap-note recap-rise" style={step(11)}>
				Average of your first solves of the year against your most recent ones
			</p>
		</div>
	);
}

export function hasFastest(recap: Recap) {
	return recap.events.some((event) => event.best);
}

export function FastestSlide({recap}: SlideProps) {
	const events = recap.events.filter((event) => event.best).slice(0, MAX_ROWS);
	const [top, ...rest] = events;
	const solve = top.best;

	return (
		<div className="recap-slide">
			<Kicker>Fastest {getEventName(top.eventType)} solve</Kicker>
			<div className="recap-fastest-top">
				<h2 className="recap-number recap-pop" style={step(1)}>
					{getTimeString(solve?.time)}
				</h2>
				{solve && hasScrambleVisual(solve.event_type) && (
					<div className="recap-fastest-visual recap-spin" style={step(2)}>
						<ScrambleVisual
							width="96px"
							frontFace
							scramble={solve.scramble}
							eventType={solve.event_type}
						/>
					</div>
				)}
			</div>
			<p className="recap-lead recap-rise" style={step(3)}>
				set on {dayjs(solve?.started_at).format('MMMM D')}
				{recap.pbCount > 0 && ` · ${plural(recap.pbCount, 'single PB')} broken this year`}
			</p>
			{rest.length > 0 && (
				<div className="recap-facts">
					{rest.map((event, index) => (
						<div
							key={event.eventType}
							className="recap-fact recap-rise"
							style={step(index + 6)}
						>
							<strong>{getTimeString(event.best?.time)}</strong>
							<span>{getEventName(event.eventType)}</span>
						</div>
					))}
				</div>
			)}
		</div>
	);
}

export function HabitsSlide({recap}: SlideProps) {
	const weekday = getPeakIndex(recap.weekdays);
	const hour = getPeakIndex(recap.hours);
	const hourPeak = Math.max(1, ...recap.hours);
	const weekdayPeak = Math.max(1, ...recap.weekdays);

	return (
		<div className="recap-slide">
			<Kicker>Your rhythm</Kicker>
			<h2 className="recap-title recap-pop" style={step(1)}>
				{WEEKDAYS[weekday]}s, {dayjs().hour(hour).format('h A')}
			</h2>
			<p className="recap-lead recap-rise" style={step(3)}>
				Your favorite day and hour to practice
			</p>
			<div className="recap-rhythm">
				<ol className="recap-bars recap-bars-week">
					{recap.weekdays.map((count, day) => (
						<li key={day} className={cn({'recap-bars-peak': day === weekday})}>
							<span className="recap-bars-track">
								<span
									style={{
										...step(day),
										height: `${Math.max(1.5, (count / weekdayPeak) * 100)}%`,
									}}
								/>
							</span>
							<small>{WEEKDAYS[day].slice(0, 3)}</small>
						</li>
					))}
				</ol>
				<ol className="recap-bars recap-bars-hours">
					{recap.hours.map((count, index) => (
						<li key={index} className={cn({'recap-bars-peak': index === hour})}>
							<span className="recap-bars-track">
								<span
									style={{
										...step(index * 0.5 + 4),
										height: `${Math.max(1.5, (count / hourPeak) * 100)}%`,
									}}
								/>
							</span>
							<small>
								{index % 6 === 0 ? dayjs().hour(index).format('h A') : ''}
							</small>
						</li>
					))}
				</ol>
			</div>
		</div>
	);
}

export function MatchesSlide({recap, matches}: SlideProps) {
	const played = matches?.matches_played ?? 0;
	const won = matches?.matches_won ?? 0;
	const lost = matches?.matches_lost ?? 0;

	return (
		<div className="recap-slide">
			<Kicker>Head to head</Kicker>
			<h2 className="recap-number recap-pop" style={step(1)}>
				<CountUp value={Math.round((won / Math.max(1, played)) * 100)} />%
			</h2>
			<p className="recap-lead recap-rise" style={step(3)}>
				win rate across {played.toLocaleString()} 1v1 {played === 1 ? 'match' : 'matches'}{' '}
				in {recap.year}
			</p>
			<div className="recap-facts">
				<div className="recap-fact recap-rise" style={step(6)}>
					<strong>{won}</strong>
					<span>{won === 1 ? 'win' : 'wins'}</span>
				</div>
				<div className="recap-fact recap-rise" style={step(7)}>
					<strong>{lost}</strong>
					<span>{lost === 1 ? 'loss' : 'losses'}</span>
				</div>
			</div>
		</div>
	);
}

export function SummarySlide({recap, onReplay, onClose}: SlideProps) {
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
			<Kicker>That was your {recap.year}</Kicker>
			<h2 className="recap-title recap-pop" style={step(1)}>
				Keep cubing
			</h2>
			<div className="recap-summary">
				{tiles.map((tile, index) => (
					<div key={tile.label} className="recap-flip" style={step(index + 3)}>
						<span>{tile.label}</span>
						<strong>{tile.value}</strong>
					</div>
				))}
			</div>
			<div className="recap-actions recap-rise" style={step(11)}>
				<Button variant="ghost" className="recap-pill rounded-full" onClick={onReplay}>
					Replay
				</Button>
				<Button className="recap-pill recap-pill-active rounded-full" onClick={onClose}>
					Done
				</Button>
			</div>
		</div>
	);
}
