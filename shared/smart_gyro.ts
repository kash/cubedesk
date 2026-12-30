export interface SmartGyroOrientation {
	x: number;
	y: number;
	z: number;
	w: number;
}

export interface SmartGyroSample extends SmartGyroOrientation {
	time: number;
}

const VERSION = 1;
const COMPONENTS = ['x', 'y', 'z', 'w'] as const;
const COMPONENT_BITS = 10;
const COMPONENT_MAX = 2 ** COMPONENT_BITS - 2;
const MAX_VARINT_BYTES = 5;
export const MAX_SMART_GYRO_SAMPLES = 12_000;
export const GYRO_TAIL_MS = 2000;
export const MAX_SMART_GYRO_BASE64_LENGTH = 4 * Math.ceil((MAX_SMART_GYRO_SAMPLES * 7 + 16) / 3);

export function isSmartGyroOrientation(orientation: SmartGyroOrientation) {
	const length = Math.hypot(...COMPONENTS.map((component) => orientation[component]));
	return Number.isFinite(length) && length > 0;
}

export function packOrientation(orientation: SmartGyroOrientation) {
	const values = isSmartGyroOrientation(orientation)
		? COMPONENTS.map((component) => orientation[component])
		: [0, 0, 0, 1];
	const length = Math.hypot(...values);
	let largest = 0;
	for (let i = 1; i < values.length; i++) {
		if (Math.abs(values[i]) > Math.abs(values[largest])) largest = i;
	}
	const sign = values[largest] < 0 ? -1 : 1;

	let packed = largest;
	for (let i = 0; i < values.length; i++) {
		if (i === largest) continue;
		const scaled = ((sign * values[i]) / length / Math.SQRT1_2 + 1) / 2;
		packed =
			packed * 2 ** COMPONENT_BITS +
			Math.round(Math.min(1, Math.max(0, scaled)) * COMPONENT_MAX);
	}
	return packed;
}

export function unpackOrientation(packed: number): SmartGyroOrientation {
	const largest = Math.floor(packed / 2 ** (COMPONENT_BITS * 3));
	const values = [0, 0, 0, 0];
	let rest = packed;
	let squares = 0;
	for (let i = values.length - 1; i >= 0; i--) {
		if (i === largest) continue;
		const component = rest % 2 ** COMPONENT_BITS;
		if (component > COMPONENT_MAX) throw new Error('Invalid smart gyro component');
		values[i] = ((component / COMPONENT_MAX) * 2 - 1) * Math.SQRT1_2;
		squares += values[i] ** 2;
		rest = Math.floor(rest / 2 ** COMPONENT_BITS);
	}
	if (squares > 1) throw new Error('Invalid smart gyro orientation');
	values[largest] = Math.sqrt(1 - squares);
	if (values.some((value) => Math.abs(value) > values[largest] + 4 / COMPONENT_MAX)) {
		throw new Error('Invalid smart gyro orientation');
	}
	const [x, y, z, w] = values;
	return {x, y, z, w};
}

function writeVarint(bytes: number[], value: number) {
	while (value >= 0x80) {
		bytes.push((value % 0x80) + 0x80);
		value = Math.floor(value / 0x80);
	}
	bytes.push(value);
}

export function encodeSmartGyro(samples: SmartGyroSample[]) {
	const count = Math.min(samples.length, MAX_SMART_GYRO_SAMPLES);
	const step = (samples.length - 1) / Math.max(1, count - 1);
	const kept: {time: number; packed: number}[] = [];
	let held: (typeof kept)[number] | null = null;
	for (let i = 0; i < count; i++) {
		const sample = samples[Math.round(i * step)];
		if (!Number.isSafeInteger(Math.round(sample.time))) continue;
		const entry = {time: Math.round(sample.time), packed: packOrientation(sample)};
		if (kept.length && kept[kept.length - 1].packed === entry.packed) {
			held = entry;
			continue;
		}
		if (held) kept.push(held);
		held = null;
		kept.push(entry);
	}
	if (held) kept.push(held);

	const bytes = [VERSION];
	let time = 0;
	kept.forEach((entry, i) => {
		if (i) {
			const elapsed = Math.max(0, entry.time - time);
			writeVarint(bytes, elapsed);
			time += elapsed;
		} else {
			writeVarint(bytes, entry.time < 0 ? -entry.time * 2 - 1 : entry.time * 2);
			time = entry.time;
		}
		for (let byte = 0; byte < 4; byte++) {
			bytes.push(Math.floor(entry.packed / 2 ** (8 * byte)) % 0x100);
		}
	});
	return new Uint8Array(bytes);
}

export function decodeSmartGyro(bytes: Uint8Array): SmartGyroSample[] {
	if (!bytes.length) return [];
	if (bytes[0] !== VERSION) throw new Error(`Unknown smart gyro version: ${bytes[0]}`);

	let position = 1;
	const readVarint = () => {
		let value = 0;
		let scale = 1;
		for (let length = 0; length < MAX_VARINT_BYTES; length++) {
			if (position >= bytes.length) throw new Error('Truncated smart gyro data');
			const byte = bytes[position++];
			value += (byte % 0x80) * scale;
			if (byte < 0x80) return value;
			scale *= 0x80;
		}
		throw new Error('Invalid smart gyro time');
	};

	const samples: SmartGyroSample[] = [];
	let time = 0;
	while (position < bytes.length) {
		if (samples.length >= MAX_SMART_GYRO_SAMPLES)
			throw new Error('Too many smart gyro samples');
		const value = readVarint();
		if (samples.length) time += value;
		else time = value % 2 ? -(value + 1) / 2 : value / 2;
		if (position + 4 > bytes.length) throw new Error('Truncated smart gyro data');
		let packed = 0;
		for (let i = 3; i >= 0; i--) packed = packed * 0x100 + bytes[position + i];
		position += 4;

		const orientation = unpackOrientation(packed);
		const previous = samples[samples.length - 1];
		const flipped =
			previous !== undefined &&
			COMPONENTS.reduce((dot, key) => dot + previous[key] * orientation[key], 0) < 0;
		if (flipped) COMPONENTS.forEach((key) => (orientation[key] = -orientation[key]));
		samples.push({time, ...orientation});
	}
	return samples;
}

export function smartGyroToBase64(bytes: Uint8Array) {
	let binary = '';
	for (let i = 0; i < bytes.length; i += 0x8000) {
		binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	}
	return btoa(binary);
}

export function smartGyroFromBase64(encoded: string) {
	const binary = atob(encoded);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
	return bytes;
}

export function appendSmartGyro(data: Uint8Array, tail: SmartGyroSample[], duration: number) {
	if (
		!tail.length ||
		tail[0].time <= duration ||
		tail[tail.length - 1].time > duration + GYRO_TAIL_MS
	)
		return null;
	const samples = decodeSmartGyro(data);
	if (!samples.length || samples[samples.length - 1].time > duration) return null;
	return encodeSmartGyro([...samples, ...tail]);
}
