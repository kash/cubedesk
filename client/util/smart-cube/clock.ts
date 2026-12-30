import type {SmartTimingSource} from '@/generated/prisma/enums';
import type {SmartCubeEvent, SmartCubeMoveEvent} from '@/util/smart-cube/protocol';

export interface SmartTurnTiming {
	cubeTime: number;
	segment: number;
	rate: number;
	receivedAt: number;
	estimated?: boolean;
}

export interface TimedTurn {
	completedAt: Date | number;
	timing?: SmartTurnTiming;
}

interface ClockSample {
	cubeTime: number;
	hostTime: number;
	group: number;
}

const DISCONTINUITY_MS = 2000;
const MAX_DELIVERY_DELAY_MS = 10_000;
const RATE_WINDOW_MS = 90_000;
const RATE_WINDOW_SAMPLES = 400;
const OFFSET_WINDOW_MS = 30_000;
const OFFSET_WINDOW_SAMPLES = 32;
const RATE_PRIOR_WEIGHT = 2.25e6;
const OUTLIER_MS = 60;
const FIT_PASSES = 3;
const ENVELOPE_SAMPLES = 5;
const MAX_RATE_ERROR = 0.05;
const MAX_CLOCK_SKEW = 0.1;
const SETTLED_RATE_ERROR = 0.002;
const SETTLED_SAMPLES = 12;
const SETTLED_SPAN_MS = 5000;
const CLOCK_STEP_MS = 150;
const STEP_SUPPORT_MS = 1000;
const MAX_CLOCK_STEPS = 2;

let lastSegment = 0;

export function hostNow() {
	return performance.now();
}

export function eventHostTime(event: Event) {
	const now = performance.now();
	return event.timeStamp > 0 && event.timeStamp <= now ? event.timeStamp : now;
}

export function hostToWallClock(hostTime: number) {
	return performance.timeOrigin + hostTime;
}

function median(values: number[]) {
	const sorted = [...values].sort((a, b) => a - b);
	const middle = sorted.length >> 1;
	return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function mean(values: number[]) {
	return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function groupSamples(samples: ClockSample[]) {
	const groups: ClockSample[][] = [];
	for (const sample of samples) {
		const group = groups[groups.length - 1];
		if (group && group[0].group === sample.group) group.push(sample);
		else groups.push([sample]);
	}
	return groups;
}

function fitClockRate(samples: ClockSample[], priorRate: number, currentRate: number) {
	const groups = groupSamples(samples);
	let rate = currentRate;
	for (let pass = 0; pass < FIT_PASSES; pass++) {
		let sxx = 0;
		let sxy = 0;
		for (const group of groups) {
			const origin = group[0];
			const xs = group.map((sample) => sample.cubeTime - origin.cubeTime);
			const residuals = xs.map((x, i) => group[i].hostTime - origin.hostTime - rate * x);
			const center = median(residuals);
			const ys = residuals.map(
				(residual, i) =>
					rate * xs[i] +
					Math.min(center + OUTLIER_MS, Math.max(center - OUTLIER_MS, residual)),
			);
			const meanX = mean(xs);
			const meanY = mean(ys);
			for (let i = 0; i < xs.length; i++) {
				sxx += (xs[i] - meanX) ** 2;
				sxy += (xs[i] - meanX) * (ys[i] - meanY);
			}
		}
		const fitted = (sxy + RATE_PRIOR_WEIGHT * priorRate) / (sxx + RATE_PRIOR_WEIGHT);
		rate = fitted > 0.5 && fitted < 2 ? fitted : priorRate;
	}
	return rate;
}

export class SmartCubeClock {
	private samples: ClockSample[] = [];
	private segment = 0;
	private groups = 0;
	private group = 0;
	private anchor = 0;
	private rate = 1;
	private priorRate = 1;
	private lastCubeTime: number | null = null;
	private lastCompletedAt = -Infinity;

	stamp(events: SmartCubeEvent[], now = hostNow()): SmartCubeEvent[] {
		const {arrivals, receipts} = this.impliedArrivals(events, now);
		return events.map((event, i) =>
			event.type === 'MOVE' ? this.stampMove(event, arrivals[i], receipts[i]) : event,
		);
	}

	interrupt() {
		this.lastCubeTime = null;
	}

	private impliedArrivals(events: SmartCubeEvent[], now: number) {
		const arrivals = new Array<number>(events.length).fill(now);
		const receipts = new Array<number>(events.length).fill(now);
		let reference: {cubeTime: number; receivedAt: number} | null = null;
		for (let i = events.length - 1; i >= 0; i--) {
			const event = events[i];
			if (event.type !== 'MOVE') continue;
			const {cubeTime, receivedAt} = event;
			receipts[i] = receivedAt ?? reference?.receivedAt ?? now;
			if (cubeTime === undefined) {
				arrivals[i] = receivedAt ?? now;
			} else if (receivedAt !== undefined) {
				reference = {cubeTime, receivedAt};
				arrivals[i] = receivedAt;
			} else if (reference) {
				arrivals[i] = reference.receivedAt - this.rate * (reference.cubeTime - cubeTime);
			}
		}
		return {arrivals, receipts};
	}

	private stampMove(
		event: SmartCubeMoveEvent,
		arrival: number,
		received: number,
	): SmartCubeMoveEvent {
		const {cubeTime} = event;
		if (cubeTime === undefined) return {...event, completedAt: this.advance(arrival)};

		if (this.lastCubeTime === null || cubeTime < this.lastCubeTime) {
			this.segment = ++lastSegment;
			this.group = this.anchor = ++this.groups;
		} else if (!this.follows(this.group, cubeTime, arrival)) {
			if (this.group !== this.anchor && this.follows(this.anchor, cubeTime, arrival)) {
				this.group = this.anchor;
				this.samples = this.samples.filter((sample) => sample.group <= this.anchor);
			} else {
				this.group = ++this.groups;
			}
		}
		this.lastCubeTime = cubeTime;
		if (event.receivedAt !== undefined) {
			this.addSample({cubeTime, hostTime: event.receivedAt, group: this.group});
		}

		return {
			...event,
			completedAt: this.advance(this.estimateHostTime(cubeTime, arrival)),
			timing: {
				cubeTime,
				segment: this.segment,
				rate: this.rate,
				receivedAt: hostToWallClock(received),
				estimated: event.estimated,
			},
		};
	}

	private advance(hostTime: number) {
		this.lastCompletedAt = Math.max(this.lastCompletedAt, hostToWallClock(hostTime));
		return this.lastCompletedAt;
	}

	private follows(group: number, cubeTime: number, arrival: number) {
		const recent = this.samples
			.filter((sample) => sample.group === group)
			.slice(-ENVELOPE_SAMPLES);
		if (!recent.length) return group === this.group;

		const earliest = Math.min(
			...recent.map((sample) => sample.hostTime + this.rate * (cubeTime - sample.cubeTime)),
		);
		const settled =
			this.samples.length >= SETTLED_SAMPLES &&
			this.samples[this.samples.length - 1].cubeTime - this.samples[0].cubeTime >=
				SETTLED_SPAN_MS;
		const rateError = settled ? SETTLED_RATE_ERROR : MAX_RATE_ERROR;
		const tolerance = OUTLIER_MS + rateError * this.rate * (cubeTime - recent[0].cubeTime);
		return Math.abs(arrival - earliest) <= tolerance;
	}

	private addSample(sample: ClockSample) {
		this.samples.push(sample);
		const first = this.samples.find((old) => old.group === sample.group) ?? sample;
		if (sample.group !== this.anchor && sample.hostTime - first.hostTime >= STEP_SUPPORT_MS) {
			const anchor = this.anchor;
			this.anchor = sample.group;
			this.samples = this.samples.filter(
				(old) => old.group <= anchor || old.group === sample.group,
			);
		}

		const expired = this.samples.findIndex(
			(old, i) =>
				this.samples.length - i <= RATE_WINDOW_SAMPLES &&
				sample.hostTime - old.hostTime <= RATE_WINDOW_MS,
		);
		if (expired > 0) {
			this.priorRate = this.rate;
			this.samples.splice(0, expired);
		}
		this.rate = fitClockRate(this.samples, this.priorRate, this.rate);
	}

	private estimateHostTime(cubeTime: number, arrival: number) {
		for (const group of new Set([this.anchor, this.group])) {
			const recent = this.samples
				.filter(
					(sample) =>
						sample.group === group && cubeTime - sample.cubeTime <= OFFSET_WINDOW_MS,
				)
				.slice(-OFFSET_WINDOW_SAMPLES);
			if (!recent.length) continue;

			const expected = median(
				recent.map((sample) => sample.hostTime + this.rate * (cubeTime - sample.cubeTime)),
			);
			if (Math.abs(arrival - expected) <= DISCONTINUITY_MS) return expected;
		}
		return arrival;
	}
}

function turnTime(turn: TimedTurn) {
	return typeof turn.completedAt === 'number' ? turn.completedAt : turn.completedAt.getTime();
}

function alignRun(timings: SmartTurnTiming[], rate: number) {
	if (Math.abs(rate - 1) > MAX_CLOCK_SKEW) return null;
	const elapsed = timings.map((timing) => rate * (timing.cubeTime - timings[0].cubeTime));
	const residuals = timings.map((timing, i) => timing.receivedAt - elapsed[i]);
	const waited = (from: number, to: number) => timings[to].receivedAt - timings[from].receivedAt;

	const starts = [0];
	let lowest = residuals[0];
	let advanced = 0;
	for (let i = 1; i < timings.length; i++) {
		if (elapsed[i] > elapsed[i - 1]) advanced = i;
		if (waited(advanced, i) > CLOCK_STEP_MS && i - advanced > 1) return null;
		let ahead = residuals[i];
		let support = 0;
		for (let j = i + 1; j < timings.length && waited(i, j) <= STEP_SUPPORT_MS; j++) {
			ahead = Math.min(ahead, residuals[j]);
			support = waited(i, j);
		}

		const supported = support >= STEP_SUPPORT_MS / 2;
		const established = waited(starts[starts.length - 1], i - 1) >= STEP_SUPPORT_MS / 2;
		const lateBurst =
			established &&
			!supported &&
			waited(i, timings.length - 1) < CLOCK_STEP_MS &&
			elapsed[i] > elapsed[i - 1] &&
			elapsed[i] - elapsed[i - 1] < STEP_SUPPORT_MS;
		const tolerance = lateBurst
			? MAX_DELIVERY_DELAY_MS
			: supported || starts.length > 1
				? CLOCK_STEP_MS
				: DISCONTINUITY_MS;
		const slower = ahead - lowest > tolerance;
		const faster = established && lowest - residuals[i] > CLOCK_STEP_MS;
		if (slower || faster) {
			starts.push(i);
			if (starts.length > MAX_CLOCK_STEPS + 1) return null;
			lowest = residuals[i];
		} else {
			lowest = Math.min(lowest, residuals[i]);
		}
	}

	const times = starts.flatMap((start, i) => {
		const stretch = residuals.slice(start, starts[i + 1]);
		const offset = Math.min(...stretch);
		return stretch.map((_, j) => elapsed[start + j] + offset);
	});
	for (let i = 0; i < timings.length; i++) {
		const delay = timings[i].receivedAt - times[i];
		if (delay <= DISCONTINUITY_MS) continue;
		if (delay > MAX_DELIVERY_DELAY_MS || !i) return null;
		if (
			i + 1 < timings.length &&
			(waited(i, i + 1) > OUTLIER_MS || elapsed[i + 1] - elapsed[i] > STEP_SUPPORT_MS)
		) {
			return null;
		}
	}
	return {times, starts};
}

function ascending(times: number[]) {
	let latest = -Infinity;
	return times.map((time) => (latest = Math.max(latest, time)));
}

export function turnTimes(
	turns: TimedTurn[],
	solveStart = 0,
): {times: number[]; source: SmartTimingSource} {
	const rate = turns.findLast((turn) => turn.timing)?.timing?.rate ?? 1;
	const times = turns.map(turnTime);
	let hardwareGaps = 0;
	let estimated = false;

	for (let start = 0; start < turns.length;) {
		const run: SmartTurnTiming[] = [];
		for (let i = start; i < turns.length; i++) {
			const timing = turns[i].timing;
			const previous = run[run.length - 1];
			if (!timing) break;
			if (
				previous &&
				(timing.segment !== previous.segment || timing.cubeTime < previous.cubeTime)
			) {
				break;
			}
			run.push(timing);
		}
		if (!run.length) {
			start += 1;
			continue;
		}

		const aligned = alignRun(run, rate);
		if (!aligned) {
			return {
				times: ascending(turns.map((turn) => turn.timing?.receivedAt ?? turnTime(turn))),
				source: 'host',
			};
		}
		aligned.times.forEach((time, i) => {
			times[start + i] = time;
			if (start + i < solveStart) return;
			estimated ||= !!run[i].estimated;
			if (start + i === solveStart || aligned.starts.includes(i)) return;
			if (!run[i].estimated && !run[i - 1].estimated) hardwareGaps++;
		});
		start += run.length;
	}

	const gaps = turns.length - solveStart - 1;
	const source =
		hardwareGaps === gaps && gaps > 0
			? 'hardware'
			: hardwareGaps || estimated
				? 'mixed'
				: 'host';
	return {times: ascending(times), source};
}
