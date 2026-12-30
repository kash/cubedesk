import type {SmartCubeOrientation} from '@/util/smart-cube/protocol';
import {GYRO_TAIL_MS, isSmartGyroOrientation, type SmartGyroSample} from '@/shared/smart_gyro';

const MIN_INTERVAL_MS = 20;
const MAX_SAMPLES = 30_000;

export default class GyroRecorder {
	private samples: SmartGyroSample[] = [];
	private interval = MIN_INTERVAL_MS;
	private heldFrom: number | null = null;
	private finishTail?: (until: number) => void;

	record(orientation: SmartCubeOrientation, time: number) {
		if (!Number.isFinite(time) || !isSmartGyroOrientation(orientation)) return;
		const last = this.samples[this.samples.length - 1];
		if (last && time - last.time < this.interval) return;

		this.samples.push({time, ...orientation});
		if (this.samples.length > MAX_SAMPLES) this.trim();
	}

	hold(from: number) {
		this.heldFrom = from;
		this.interval = MIN_INTERVAL_MS;
	}

	release() {
		this.heldFrom = null;
		this.interval = MIN_INTERVAL_MS;
	}

	between(from: number, to: number, origin: number): SmartGyroSample[] {
		return this.samples
			.filter((sample) => sample.time >= from && sample.time <= to)
			.map((sample) => ({...sample, time: sample.time - origin}));
	}

	captureTail(origin: number, duration: number, save: (tail: SmartGyroSample[]) => void) {
		const end = origin + duration;
		const until = end + GYRO_TAIL_MS;
		let tail: SmartGyroSample[] = [];
		const finish = (to: number) => {
			tail = this.between(end, Math.min(to, until), origin).filter(
				(sample) => Math.round(sample.time) > duration,
			);
		};
		this.finishTail = finish;
		setTimeout(() => {
			if (this.finishTail === finish) this.stopTail(until);
			if (tail.length) save(tail);
		}, GYRO_TAIL_MS);
	}

	stopTail(time: number) {
		this.finishTail?.(time);
		this.finishTail = undefined;
	}

	clear() {
		this.stopTail(Infinity);
		this.samples = [];
		this.release();
	}

	private trim() {
		const {heldFrom} = this;
		const held =
			heldFrom === null ? -1 : this.samples.findIndex((sample) => sample.time >= heldFrom);
		if (held < 0) {
			this.samples.splice(0, MAX_SAMPLES / 2);
		} else if (held > 0) {
			this.samples.splice(0, held);
		} else {
			this.samples = this.samples.filter((_, i) => i % 2 === 0);
			this.interval *= 2;
		}
	}
}
