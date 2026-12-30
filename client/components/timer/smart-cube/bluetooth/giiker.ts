import GiikerUtil from '@/components/timer/smart-cube/bluetooth/giiker_util';
import SmartCube, {SmartCubeCallbacks} from '@/components/timer/smart-cube/bluetooth/smart_cube';

export default class Giiker extends SmartCube {
	device: BluetoothDevice;
	connected = false;
	batteryInterval: NodeJS.Timeout | null = null;
	giiker: GiikerUtil | null = null;

	constructor(device: BluetoothDevice, callbacks: SmartCubeCallbacks) {
		super(callbacks);

		this.device = device;
	}

	static SERVICE_UUID = '0000aadb-0000-1000-8000-00805f9b34fb';
	static opServices = [Giiker.SERVICE_UUID];

	init = async () => {
		const giiker = new GiikerUtil(this.device);
		await giiker.connect();
		giiker.moves.subscribe(({move, receivedAt}) => {
			if (this.connected) {
				this.alertTurnCube(move, receivedAt);
			}
		});

		giiker.connected.subscribe((server) => {
			this.connected = true;
			this.alertConnected(server);
			this.alertCubeState(giiker.stateString);
			this.updateBattery();
		});

		giiker.disconnected.subscribe(() => {
			this.connected = false;
			if (this.batteryInterval) {
				clearInterval(this.batteryInterval);
				this.batteryInterval = null;
			}

			this.alertDisconnected();
		});

		this.batteryInterval = setInterval(() => {
			this.updateBattery();
		}, 10000);

		this.giiker = giiker;
	};

	updateBattery = async () => {
		if (!this.giiker) {
			return;
		}

		const level = await this.giiker.getBatteryLevel().catch(() => null);
		if (this.connected && level !== null) this.alertBatteryLevel(level);
	};
}
