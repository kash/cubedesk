const BAUD = 1200;
const PACKET = /^([ILRCAS ])(\d)([0-5]\d)(\d{2,3})(.)\n\r$/;

export interface StackMatFrame {
	header: string;
	timeMs: number;
}

function parsePacket(packet: string): StackMatFrame | null {
	const match = PACKET.exec(packet);
	if (!match) return null;

	const [, header, minutes, seconds, fraction, checksum] = match;
	let sum = 64;
	for (const digit of minutes + seconds + fraction) sum += Number(digit);
	if (sum !== checksum.charCodeAt(0)) return null;

	return {
		header,
		timeMs: Number(minutes) * 60000 + Number(seconds) * 1000 + Number(fraction.padEnd(3, '0')),
	};
}

export class StackMatDecoder {
	private readonly bitSamples: number;
	private readonly peakDecay: number;
	private readonly delay: Float32Array;
	private cursor = 0;
	private peak = 0;
	private position = 0;
	private lastEdge = -Infinity;
	private direction = 0;
	private startDirection = 0;
	private nextSample = Infinity;
	private bit = 0;
	private byte = 0;
	private packet = '';

	constructor(
		sampleRate: number,
		private readonly emit: (frame: StackMatFrame) => void,
	) {
		this.bitSamples = sampleRate / BAUD;
		this.peakDecay = Math.exp(-10 / sampleRate);
		this.delay = new Float32Array(Math.round(this.bitSamples / 4));
	}

	process(samples: Float32Array) {
		for (const sample of samples) {
			const change = sample - this.delay[this.cursor];
			this.delay[this.cursor] = sample;
			this.cursor = (this.cursor + 1) % this.delay.length;
			this.peak = Math.max(Math.abs(change), this.peak * this.peakDecay, 0.001);
			this.position++;

			if (
				Math.abs(change) > this.peak * 0.4 &&
				this.position - this.lastEdge > this.bitSamples / 2
			) {
				this.edge(Math.sign(change));
			}

			if (this.position >= this.nextSample) this.sampleBit();
		}
	}

	private edge(direction: number) {
		if (this.position - this.lastEdge > 10 * this.bitSamples) {
			this.packet = '';
			this.startDirection = direction;
			this.nextSample = Infinity;
		} else if (direction === this.direction) {
			return;
		}

		this.direction = direction;
		this.lastEdge = this.position;
		if (this.nextSample === Infinity && direction === this.startDirection) {
			this.nextSample = this.position + 1.5 * this.bitSamples;
			this.bit = 0;
			this.byte = 0;
		}
	}

	private sampleBit() {
		const high = this.direction !== this.startDirection;
		if (this.bit < 8) {
			if (high) this.byte |= 1 << this.bit;
			this.bit++;
			this.nextSample += this.bitSamples;
			return;
		}

		this.nextSample = Infinity;
		if (!high || this.packet.length === 10) {
			this.startDirection = 0;
			return;
		}

		this.packet += String.fromCharCode(this.byte);
		if (this.byte === 13) {
			const frame = parsePacket(this.packet);
			if (frame) this.emit(frame);
			this.packet = '';
		}
	}
}
