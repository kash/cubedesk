import {crc16modbus} from '@/util/qiyi/shared';
import Aes128 from '@/util/smart-cube/aes';

const aes = new Aes128(new Uint8Array(16).fill(0x77));
const HELLO = 0x0001;
const REPORT = 0x1003;
const HEADER_SIZE = 12;
const CRC_SIZE = 2;
const BLOCK_SIZE = 16;

export enum QiyiTimerState {
	IDLE = 0,
	INSPECTION = 1,
	READY = 2,
	RUNNING = 3,
	FINISHED = 4,
	STOPPED = 5,
	DISCONNECT = 6,
}

type TimerMessage =
	| {type: 'hello'}
	| {type: 'status'; sequence: number; state: QiyiTimerState; time: number}
	| {type: 'record'; sequence: number; acknowledged: number; time: number};

function encodeMessage(sequence: number, acknowledged: number, command: number, data: number[]) {
	const length = HEADER_SIZE + data.length + CRC_SIZE;
	const bytes = new Uint8Array(Math.ceil(length / BLOCK_SIZE) * BLOCK_SIZE);
	const view = new DataView(bytes.buffer);
	view.setUint32(0, sequence);
	view.setUint32(4, acknowledged);
	view.setUint16(8, command);
	view.setUint16(10, data.length);
	bytes.set(data, HEADER_SIZE);
	view.setUint16(length - CRC_SIZE, crc16modbus(bytes.subarray(0, length - CRC_SIZE)));
	bytes.fill(1, length);

	const packets: Uint8Array<ArrayBuffer>[] = [];
	for (let offset = 0; offset < bytes.length; offset += BLOCK_SIZE) {
		const header = offset === 0 ? [0, length + 2, 0x40, 0] : [offset / BLOCK_SIZE];
		const block = aes.encryptBlock(bytes.subarray(offset, offset + BLOCK_SIZE));
		packets.push(new Uint8Array([...header, ...block]));
	}
	return packets;
}

export function timerHello(mac: string, v2: boolean) {
	const version = v2 ? [36, 5, 0, 4, 77, 20] : [33, 8, 0, 1, 5, 90];
	const address = mac
		.split(':')
		.reverse()
		.map((byte) => parseInt(byte, 16));
	return encodeMessage(1, 0, HELLO, [0, 0, 0, 0, 0, ...version, ...address]);
}

export function acknowledgeRecord(record: Extract<TimerMessage, {type: 'record'}>) {
	return encodeMessage(record.acknowledged + 1, record.sequence, REPORT, [0]);
}

function decodeMessage(bytes: Uint8Array): TimerMessage | null {
	if (bytes.length < HEADER_SIZE + CRC_SIZE) return null;
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
	const length = view.getUint16(10);
	const end = HEADER_SIZE + length;
	if (
		end + CRC_SIZE > bytes.length ||
		crc16modbus(bytes.subarray(0, end)) !== view.getUint16(end)
	) {
		return null;
	}

	const command = view.getUint16(8);
	if (command === HELLO && length === 1 && bytes[HEADER_SIZE] === 0) return {type: 'hello'};
	if (command !== REPORT || length < 4) return null;

	const sequence = view.getUint32(0);
	const data = new DataView(bytes.buffer, bytes.byteOffset + HEADER_SIZE, length);
	const size = data.getUint16(2);
	if (size + 4 > length) return null;
	if (data.getUint8(0) === 1 && data.getUint8(1) === 1 && size >= 12) {
		return {type: 'record', sequence, acknowledged: view.getUint32(4), time: data.getUint32(8)};
	}
	if (data.getUint8(0) === 4 && data.getUint8(1) === 4 && size >= 5) {
		return {type: 'status', sequence, state: data.getUint8(4), time: data.getUint32(5)};
	}
	return null;
}

export class QiyiTimerDecoder {
	private partial: {bytes: Uint8Array; length: number; offset: number; next: number} | null =
		null;

	read(value: DataView) {
		const packet = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
		const index = packet[0];
		let message = this.partial;
		this.partial = null;

		const payload = packet.subarray(index === 0 ? 4 : 1);
		if (!payload.length || payload.length % BLOCK_SIZE !== 0) return null;
		if (index === 0) {
			const length = packet[1] - 2;
			if (length < HEADER_SIZE + CRC_SIZE) return null;
			const bytes = new Uint8Array(Math.ceil(length / BLOCK_SIZE) * BLOCK_SIZE);
			message = {bytes, length, offset: 0, next: 0};
		}
		if (
			!message ||
			index !== message.next ||
			message.offset + payload.length > message.bytes.length
		) {
			return null;
		}

		for (let i = 0; i < payload.length; i += BLOCK_SIZE) {
			message.bytes.set(
				aes.decryptBlock(payload.subarray(i, i + BLOCK_SIZE)),
				message.offset,
			);
			message.offset += BLOCK_SIZE;
		}
		if (message.offset < message.length) {
			message.next++;
			this.partial = message;
			return null;
		}
		return decodeMessage(message.bytes.subarray(0, message.length));
	}
}
