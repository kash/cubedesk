import Aes128 from '@/util/smart-cube/aes';
import {hostNow, SmartCubeClock} from '@/util/smart-cube/clock';
import {CubeConnection, GattQueue} from '@/util/smart-cube/connection';
import EventStream from '@/util/smart-cube/events';
import {
	batteryEvent,
	BitReader,
	FACES,
	moveEvent,
	SmartCubeCommand,
	SmartCubeEvent,
	SmartCubeMoveEvent,
} from '@/util/smart-cube/protocol';

function uuid(short: string) {
	return `0000${short}-0000-1000-8000-00805f9b34fb`;
}

export const GAN_GEN1_SERVICE = uuid('fff0');
export const GAN_GEN1_DEVICE_INFO_SERVICE = uuid('180a');

const BATTERY_INTERVAL = 60_000;
const MOVE_GAP_HISTORY = 9;
const FIRMWARE_KEYS = [
	[
		0xc6, 0xca, 0x15, 0xdf, 0x4f, 0x6e, 0x13, 0xb6, 0x77, 0x0d, 0xe6, 0x59, 0x3a, 0xaf, 0xba,
		0xa2,
	],
	[
		0x43, 0xe2, 0x5b, 0xd6, 0x7d, 0xdc, 0x78, 0xd8, 0x07, 0x60, 0xa3, 0xda, 0x82, 0x3c, 0x01,
		0xf1,
	],
];

async function readCipher(gatt: BluetoothRemoteGATTServer) {
	const info = await gatt.getPrimaryService(GAN_GEN1_DEVICE_INFO_SERVICE);
	const firmware = await info.getCharacteristic(uuid('2a28'));
	const version = await firmware.readValue();
	if (version.byteLength < 3) throw new Error('Incomplete GAN firmware version');

	const minor = version.getUint8(1);
	if (version.getUint8(0) !== 1 || minor > 1 || (minor === 0 && version.getUint8(2) < 8)) {
		return null;
	}

	const systemId = await info.getCharacteristic(uuid('2a23'));
	const id = await systemId.readValue();
	if (id.byteLength < 6) throw new Error('Incomplete GAN system ID');
	const key = new Uint8Array(FIRMWARE_KEYS[minor]);
	for (let i = 0; i < 6; i++) key[i] += id.getUint8(5 - i);
	return new Aes128(key);
}

function parseFacelets(data: Uint8Array) {
	if (data.length < 18) return null;
	const bytes = new Uint8Array(18);
	for (let i = 0; i < bytes.length; i++) bytes[i] = data[i ^ 1];

	const reader = new BitReader(bytes);
	const counts = new Uint8Array(FACES.length);
	let facelets = '';
	let bit = 0;
	for (let face = 0; face < FACES.length; face++) {
		for (let sticker = 0; sticker < 9; sticker++) {
			const color = sticker === 4 ? face : reader.bits(bit, 3);
			if (color >= FACES.length) return null;
			counts[color]++;
			facelets += FACES[color];
			if (sticker !== 4) bit += 3;
		}
	}
	return counts.every((count) => count === 9) ? facelets : null;
}

export class GanGen1Connection implements CubeConnection {
	readonly events = new EventStream<SmartCubeEvent>();
	private queue = new GattQueue();
	private detached = false;
	private retryTimer?: ReturnType<typeof setTimeout>;
	private nextBatteryRead = Date.now() + BATTERY_INTERVAL;
	private counter?: number;
	private serial = 0;
	private cubeTime = 0;
	private clock = new SmartCubeClock();

	private constructor(
		private device: BluetoothDevice,
		private cipher: Aes128 | null,
		private moves: BluetoothRemoteGATTCharacteristic,
		private facelets: BluetoothRemoteGATTCharacteristic,
		private battery: BluetoothRemoteGATTCharacteristic,
		private moveGaps: BluetoothRemoteGATTCharacteristic | null,
	) {}

	get id() {
		return this.device.id;
	}

	static async connect(device: BluetoothDevice, gatt: BluetoothRemoteGATTServer) {
		const cipher = await readCipher(gatt);
		const service = await gatt.getPrimaryService(GAN_GEN1_SERVICE);
		const connection = new GanGen1Connection(
			device,
			cipher,
			await service.getCharacteristic(uuid('fff5')),
			await service.getCharacteristic(uuid('fff2')),
			await service.getCharacteristic(uuid('fff7')),
			await service.getCharacteristic(uuid('fff6')).catch(() => null),
		);
		if (!gatt.connected) throw new Error('GAN cube disconnected during setup');
		device.addEventListener('gattserverdisconnected', connection.onDisconnect);
		void connection.poll();
		return connection;
	}

	private read(characteristic: BluetoothRemoteGATTCharacteristic) {
		return this.queue.run(async () => {
			if (this.detached) return null;
			const view = await characteristic.readValue();
			if (this.detached) return null;

			const data = new Uint8Array(view.buffer, view.byteOffset, view.byteLength).slice();
			if (this.cipher && data.length >= 16) {
				if (data.length > 16) {
					data.set(this.cipher.decryptBlock(data.subarray(-16)), data.length - 16);
				}
				data.set(this.cipher.decryptBlock(data.subarray(0, 16)));
			}
			return data;
		});
	}

	private async readMoveGaps(counter: number, count: number) {
		if (!this.moveGaps) return null;
		const data = await this.read(this.moveGaps).catch(() => null);
		if (!data || data.length < 1 + MOVE_GAP_HISTORY * 2) return null;

		const newerMoves = (data[0] - counter) & 0xff;
		const first = MOVE_GAP_HISTORY - newerMoves - count;
		if (first < 0) return null;
		return Array.from({length: count}, (_, i) => {
			const offset = 1 + (first + i) * 2;
			return data[offset] | (data[offset + 1] << 8);
		});
	}

	private async reportMoves(data: Uint8Array, receivedAt: number) {
		const previous = this.counter;
		this.counter = data[12];
		if (previous === undefined) return;

		const count = (this.counter - previous) & 0xff;
		if (!count) return;

		const codes = data.subarray(13, 19).subarray(-count);
		const gaps = await this.readMoveGaps(this.counter, codes.length);
		if (this.detached) return;
		if (!gaps || count > codes.length) this.clock.interrupt();

		const moves: SmartCubeMoveEvent[] = [];
		codes.forEach((code, i) => {
			if (gaps) this.cubeTime += gaps[i];
			if (code >= 18) return;
			const turn = code % 3;
			const quarters = turn === 1 ? 2 : 1;
			for (let quarter = 0; quarter < quarters; quarter++) {
				this.serial = (this.serial + 1) & 0xff;
				moves.push(
					moveEvent(
						this.serial,
						Math.floor(code / 3),
						turn === 2 ? 1 : 0,
						gaps ? this.cubeTime : undefined,
					),
				);
			}
		});
		if (!moves.length) return;
		moves[moves.length - 1].receivedAt = receivedAt;
		this.clock.stamp(moves).forEach((event) => this.events.emit(event));
	}

	private poll = async () => {
		while (!this.detached) {
			try {
				const data = await this.read(this.moves);
				const receivedAt = hostNow();
				if (!data) return;
				if (data.length < 19) break;
				await this.reportMoves(data, receivedAt);
				if (Date.now() >= this.nextBatteryRead) {
					await this.sendCubeCommand('REQUEST_BATTERY');
				}
			} catch {
				break;
			}
		}
		if (!this.detached) this.retryTimer = setTimeout(this.poll, 500);
	};

	sendCubeCommand = async (command: SmartCubeCommand) => {
		if (this.detached || command === 'REQUEST_RESET') return false;
		if (command === 'REQUEST_BATTERY') {
			this.nextBatteryRead = Date.now() + BATTERY_INTERVAL;
			const data = await this.read(this.battery);
			if (data && data.length >= 8) this.events.emit(batteryEvent(data[7]));
		} else {
			const data = await this.read(this.facelets);
			const facelets = data && parseFacelets(data);
			if (facelets) this.events.emit({type: 'FACELETS', serial: this.serial, facelets});
		}
		return true;
	};

	private onDisconnect = () => {
		try {
			this.events.emit({type: 'DISCONNECT'});
		} finally {
			void this.detach();
		}
	};

	detach = async () => {
		this.detached = true;
		clearTimeout(this.retryTimer);
		this.device.removeEventListener('gattserverdisconnected', this.onDisconnect);
		this.events.clear();
	};
}
