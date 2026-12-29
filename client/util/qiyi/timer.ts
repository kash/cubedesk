import {QIYI_CIC_LIST, readQiyiMacAddress} from '@/util/qiyi/shared';
import {
	acknowledgeRecord,
	QiyiTimerDecoder,
	QiyiTimerState,
	timerHello,
} from '@/util/qiyi/timer-protocol';
import {connectGatt, GattQueue} from '@/util/smart-cube/connection';
import EventStream from '@/util/smart-cube/events';
import {
	SmartTimerConnection,
	SmartTimerConnectionError,
	SmartTimerDriver,
	SmartTimerEvent,
	SmartTimerMacAddressRequired,
} from '@/util/smart-timer/protocol';

const SERVICE = '0000fd50-0000-1000-8000-00805f9b34fb';
const WRITE = '00000001-0000-1001-8001-00805f9b07d0';
const NOTIFY = '00000002-0000-1001-8001-00805f9b07d0';
const HELLO_TIMEOUT = 5000;
const verifiedAddresses = new WeakMap<BluetoothDevice, string>();

function originalTimerMac(name: string) {
	const match = /-([0-9a-f]{2})([0-9a-f]{2})$/i.exec(name);
	return match ? `CC:A1:00:00:${match[1]}:${match[2]}` : null;
}

class QiyiTimerConnection implements SmartTimerConnection {
	readonly events = new EventStream<SmartTimerEvent>();
	private decoder = new QiyiTimerDecoder();
	private queue = new GattQueue();
	private closed = false;
	private confirm: ((success: boolean) => void) | null = null;
	private lastSequence: number | null = null;
	private state: QiyiTimerState | null = null;

	constructor(
		private device: BluetoothDevice,
		private notify: BluetoothRemoteGATTCharacteristic,
		private write: BluetoothRemoteGATTCharacteristic,
	) {}

	async start(mac: string, v2: boolean) {
		this.device.addEventListener('gattserverdisconnected', this.onDisconnect);
		this.notify.addEventListener('characteristicvaluechanged', this.onNotification);
		await this.notify.startNotifications();

		const response = new Promise<boolean>((resolve) => {
			this.confirm = resolve;
		});
		const timeout = setTimeout(() => this.confirm?.(false), HELLO_TIMEOUT);
		try {
			await this.send(timerHello(mac, v2));
			const received = await response;
			if (this.closed)
				throw new SmartTimerConnectionError('QiYi timer disconnected while connecting.');
			return received;
		} finally {
			clearTimeout(timeout);
			this.confirm = null;
		}
	}

	private send(packets: Uint8Array<ArrayBuffer>[]) {
		return this.queue.run(async () => {
			for (const packet of packets) {
				if (this.closed) return;
				await this.write.writeValue(packet);
			}
		});
	}

	private onNotification = () => {
		const value = this.notify.value;
		if (!value || this.closed) return;
		const message = this.decoder.read(value);
		if (!message) return;

		this.confirm?.(true);
		if (message.type === 'hello') return;
		if (message.type === 'record') {
			this.send(acknowledgeRecord(message)).catch(() => {});
		}
		if (this.lastSequence !== null && ((message.sequence - this.lastSequence) | 0) <= 0) return;
		this.lastSequence = message.sequence;

		const state = message.type === 'record' ? QiyiTimerState.STOPPED : message.state;
		if (state === this.state) return;
		switch (state) {
			case QiyiTimerState.IDLE:
				this.state = state;
				this.events.emit({type: 'RESET'});
				break;
			case QiyiTimerState.INSPECTION:
			case QiyiTimerState.READY:
				if (this.state === QiyiTimerState.RUNNING) return;
				this.state = state;
				this.events.emit({type: state === QiyiTimerState.READY ? 'READY' : 'INSPECTION'});
				break;
			case QiyiTimerState.RUNNING:
				this.state = state;
				this.events.emit({type: 'RUNNING'});
				break;
			case QiyiTimerState.FINISHED:
			case QiyiTimerState.STOPPED:
				if (
					this.state !== QiyiTimerState.RUNNING ||
					!message.time ||
					message.time === 0xffffffff
				)
					return;
				this.state = QiyiTimerState.STOPPED;
				this.events.emit({type: 'STOPPED', time: message.time});
				break;
			case QiyiTimerState.DISCONNECT:
				this.onDisconnect();
				break;
		}
	};

	private onDisconnect = () => this.close(true);

	disconnect() {
		this.close(false);
	}

	private close(unexpected: boolean) {
		if (this.closed) return;
		this.closed = true;
		this.confirm?.(false);
		this.device.removeEventListener('gattserverdisconnected', this.onDisconnect);
		this.notify.removeEventListener('characteristicvaluechanged', this.onNotification);
		if (this.device.gatt?.connected) this.device.gatt.disconnect();
		if (unexpected) this.events.emit({type: 'DISCONNECT'});
		this.events.clear();
	}
}

export const QIYI_TIMER_DRIVER: SmartTimerDriver = {
	brand: 'qiyi',
	namePrefixes: ['QY-Timer'],
	services: [SERVICE],
	manufacturerData: QIYI_CIC_LIST,
	resetStartsInspection: false,

	async connect(device, macAddress) {
		const name = device.name?.trim() ?? '';
		const v2 = /^QY-Timer-V2-/i.test(name);
		const mac =
			macAddress ??
			verifiedAddresses.get(device) ??
			(await readQiyiMacAddress(device)) ??
			(v2 ? null : originalTimerMac(name));
		if (!mac) throw new SmartTimerMacAddressRequired();

		const server = await connectGatt(device);
		let connection: QiyiTimerConnection | undefined;
		try {
			const service = await server.getPrimaryService(SERVICE);
			const notify = await service.getCharacteristic(NOTIFY);
			const write = await service.getCharacteristic(WRITE);
			connection = new QiyiTimerConnection(device, notify, write);
			if (!(await connection.start(mac, v2))) {
				verifiedAddresses.delete(device);
				if (!macAddress) throw new SmartTimerMacAddressRequired();
				throw new SmartTimerConnectionError(
					"Couldn't connect to your QiYi timer. Check the MAC address and try again.",
				);
			}
			verifiedAddresses.set(device, mac);
			return connection;
		} catch (error) {
			if (connection) connection.disconnect();
			else server.disconnect();
			throw error;
		}
	},
};
