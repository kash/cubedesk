import SmartCube, {SmartCubeCallbacks} from '@/components/timer/smart-cube/bluetooth/smart_cube';
import {readGoCubeReport} from '@/util/gocube/protocol';
import {eventHostTime, hostToWallClock} from '@/util/smart-cube/clock';
import {connectGatt} from '@/util/smart-cube/connection';

export const GOCUBE_SERVICE = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
const COMMANDS = '6e400002-b5a3-f393-e0a9-e50e24dcca9e';
const REPORTS = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';
const REQUEST_STATE = 0x33;
const REQUEST_BATTERY = 0x32;

export default class Particula extends SmartCube {
	constructor(
		private device: BluetoothDevice,
		callbacks: SmartCubeCallbacks,
	) {
		super(callbacks);
	}

	async init() {
		const session = new AbortController();
		const {signal} = session;
		const active = () => !signal.aborted && this.callbacks.isActive();
		let timer: ReturnType<typeof setTimeout> | undefined;
		const stop = () => {
			session.abort();
			clearTimeout(timer);
		};

		try {
			const server = await connectGatt(this.device);
			if (!active()) return;
			this.device.addEventListener(
				'gattserverdisconnected',
				() => {
					stop();
					this.alertDisconnected();
				},
				{signal},
			);

			const service = await server.getPrimaryService(GOCUBE_SERVICE);
			const commands = await service.getCharacteristic(COMMANDS);
			const reports = await service.getCharacteristic(REPORTS);
			if (!active()) return stop();

			reports.addEventListener(
				'characteristicvaluechanged',
				(notification) => {
					if (active() && reports.value) {
						this.handleReport(
							reports.value,
							hostToWallClock(eventHostTime(notification)),
						);
					}
				},
				{signal},
			);
			await reports.startNotifications();
			if (!active()) return stop();

			const poll = async () => {
				for (const command of [REQUEST_STATE, REQUEST_BATTERY]) {
					if (!active()) return stop();
					await commands.writeValue(Uint8Array.of(command)).catch(() => {});
				}
				if (!active()) return stop();
				timer = setTimeout(poll, 10_000);
			};
			void poll();
			await this.alertConnected(server);
			if (!active()) stop();
		} catch (error) {
			stop();
			if (this.callbacks.isActive()) this.device.gatt?.disconnect();
			throw error;
		}
	}

	private handleReport(view: DataView, receivedAt: number) {
		const report = readGoCubeReport(view);
		if (!report) return;
		switch (report.type) {
			case 'turns':
				for (const move of report.moves) this.alertTurnCube(move, receivedAt);
				break;
			case 'battery':
				this.alertBatteryLevel(report.percent);
				break;
			case 'state':
				this.alertCubeState(report.facelets);
		}
	}
}
