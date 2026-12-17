import {fetchSingleSolve, fetchSolves} from '@/db/solves/query';
import {Solve} from '@/types/solve';

const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_SOLVES_FOR_IMPROVEMENT = 20;
const MAX_IMPROVEMENT_SAMPLE = 100;

export interface RecapEvent {
	eventType: string;
	solveCount: number;
	best: Solve | null;
	pbCount: number;
	sampleSize: number;
	startAvg: number | null;
	endAvg: number | null;
}

export interface RecapDay {
	date: Date;
	count: number;
}

export interface Recap {
	year: number;
	start: number;
	end: number;
	solveCount: number;
	totalTime: number;
	daysPracticed: number;
	daysElapsed: number;
	longestStreak: number;
	busiestDay: RecapDay | null;
	days: number[];
	months: number[];
	weekdays: number[];
	hours: number[];
	dnfCount: number;
	plusTwoCount: number;
	pbCount: number;
	events: RecapEvent[];
}

function getYearStart(year: number) {
	return new Date(year, 0, 1).getTime();
}

function mean(values: number[]) {
	return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function getRecapYears(): number[] {
	const first = fetchSingleSolve(
		{from_timer: true, started_at: {$gt: 0}},
		{sortBy: 'started_at'},
	);
	const last = fetchSingleSolve({from_timer: true, started_at: {$gt: 0}});
	if (!first?.started_at || !last?.started_at) {
		return [];
	}

	const years: number[] = [];
	const firstYear = new Date(first.started_at).getFullYear();
	for (let year = new Date(last.started_at).getFullYear(); year >= firstYear; year--) {
		const solve = fetchSingleSolve({
			from_timer: true,
			started_at: {$gt: getYearStart(year) - 1, $lt: getYearStart(year + 1)},
		});
		if (solve) {
			years.push(year);
		}
	}

	return years;
}

export function getRecap(year: number): Recap {
	const start = getYearStart(year);
	const end = getYearStart(year + 1);

	const solves = fetchSolves(
		{from_timer: true, started_at: {$gt: start - 1, $lt: end}},
		{sortBy: 'started_at'},
	);

	const bestBefore = new Map<string, number>();
	const earlier = fetchSolves({from_timer: true, dnf: false, started_at: {$gt: 0, $lt: start}});
	for (const solve of earlier) {
		if (solve.time > 0 && solve.time < (bestBefore.get(solve.event_type) ?? Infinity)) {
			bestBefore.set(solve.event_type, solve.time);
		}
	}

	const months = new Array<number>(12).fill(0);
	const weekdays = new Array<number>(7).fill(0);
	const hours = new Array<number>(24).fill(0);
	const dayCounts = new Map<number, number>();
	const events = new Map<string, {event: RecapEvent; times: number[]; best: number}>();

	let totalTime = 0;
	let dnfCount = 0;
	let plusTwoCount = 0;

	for (const solve of solves) {
		const date = new Date(solve.started_at ?? start);
		const day = Math.round(
			(new Date(year, date.getMonth(), date.getDate()).getTime() - start) / DAY_MS,
		);

		months[date.getMonth()]++;
		weekdays[date.getDay()]++;
		hours[date.getHours()]++;
		dayCounts.set(day, (dayCounts.get(day) ?? 0) + 1);

		totalTime += solve.dnf ? (solve.raw_time ?? 0) : solve.time;
		if (solve.dnf) {
			dnfCount++;
		}
		if (solve.plus_two) {
			plusTwoCount++;
		}

		let entry = events.get(solve.event_type);
		if (!entry) {
			entry = {
				event: {
					eventType: solve.event_type,
					solveCount: 0,
					best: null,
					pbCount: 0,
					sampleSize: 0,
					startAvg: null,
					endAvg: null,
				},
				times: [],
				best: bestBefore.get(solve.event_type) ?? Infinity,
			};
			events.set(solve.event_type, entry);
		}

		entry.event.solveCount++;
		if (solve.dnf || !(solve.time > 0)) {
			continue;
		}

		entry.times.push(solve.time);
		if (!entry.event.best || solve.time < entry.event.best.time) {
			entry.event.best = solve;
		}
		if (solve.time < entry.best) {
			if (entry.best !== Infinity) {
				entry.event.pbCount++;
			}
			entry.best = solve.time;
		}
	}

	for (const {event, times} of events.values()) {
		if (times.length < MIN_SOLVES_FOR_IMPROVEMENT) {
			continue;
		}
		event.sampleSize = Math.min(MAX_IMPROVEMENT_SAMPLE, Math.floor(times.length / 2));
		event.startAvg = mean(times.slice(0, event.sampleSize));
		event.endAvg = mean(times.slice(-event.sampleSize));
	}

	let longestStreak = 0;
	let streak = 0;
	let previousDay = -2;
	let busiestDay: RecapDay | null = null;
	for (const day of [...dayCounts.keys()].sort((a, b) => a - b)) {
		streak = day === previousDay + 1 ? streak + 1 : 1;
		previousDay = day;
		longestStreak = Math.max(longestStreak, streak);

		const count = dayCounts.get(day) ?? 0;
		if (!busiestDay || count > busiestDay.count) {
			busiestDay = {date: new Date(year, 0, day + 1), count};
		}
	}

	const days = new Array<number>(Math.round((end - start) / DAY_MS)).fill(0);
	for (const [day, count] of dayCounts) {
		days[day] = count;
	}

	const now = new Date();
	const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
	const daysInYear = Math.round((end - start) / DAY_MS);
	const daysElapsed = Math.max(1, Math.min(daysInYear, Math.round((today - start) / DAY_MS) + 1));

	const eventList = [...events.values()]
		.map((entry) => entry.event)
		.sort((a, b) => b.solveCount - a.solveCount);

	return {
		year,
		start,
		end,
		solveCount: solves.length,
		totalTime,
		daysPracticed: dayCounts.size,
		daysElapsed,
		longestStreak,
		busiestDay,
		days,
		months,
		weekdays,
		hours,
		dnfCount,
		plusTwoCount,
		pbCount: eventList.reduce((sum, event) => sum + event.pbCount, 0),
		events: eventList,
	};
}
