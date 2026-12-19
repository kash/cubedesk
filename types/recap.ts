import type {RecapMatchStats} from '@/types/stats';

export interface RecapSolve {
	time: number;
	scramble: string | null;
	started_at: number | null;
}

export interface RecapEvent {
	eventType: string;
	solveCount: number;
	best: RecapSolve | null;
	pbCount: number;
	sampleSize: number;
	startAvg: number | null;
	endAvg: number | null;
}

export interface RecapDay {
	date: number;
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

export interface RecapCommunity {
	cubers: number;
	totalSolves: number;
	solvesAhead: number;
	daysAhead: number;
}

export interface SharedRecap {
	code: string;
	username: string | null;
	avatarPath: string | null;
	recap: Recap;
	matches: RecapMatchStats | null;
	community: RecapCommunity | null;
}
