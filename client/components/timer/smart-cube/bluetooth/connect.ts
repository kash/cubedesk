import GAN from '@/components/timer/smart-cube/bluetooth/gan';
import Giiker from '@/components/timer/smart-cube/bluetooth/giiker';
import MoYu from '@/components/timer/smart-cube/bluetooth/moyu';
import MoYuMhc from '@/components/timer/smart-cube/bluetooth/moyu_mhc';
import Particula, {GOCUBE_SERVICE} from '@/components/timer/smart-cube/bluetooth/particula';
import QiYi from '@/components/timer/smart-cube/bluetooth/qiyi';
import SmartCube, {
	SmartCubeCallbacks,
	SmartCubeConnectionError,
} from '@/components/timer/smart-cube/bluetooth/smart_cube';
import {GAN_CIC_LIST} from '@/util/gan/cube';
import {MOYU_CIC_LIST, MOYU_NAME_PREFIXES, MOYU32_SERVICE} from '@/util/moyu/cube';
import {MHC_NAME_PREFIX, MHC_SERVICE} from '@/util/moyu/mhc';
import {isQiyiCube, QIYI_NAME_PREFIXES, QIYI_SERVICE} from '@/util/qiyi/cube';
import {QIYI_CIC_LIST} from '@/util/qiyi/shared';
import {getCubeName, readLastCube, rememberCube} from '@/util/smart-cube/bluetooth';
import {connectGatt, findPermittedDevice, waitForAdvertisement} from '@/util/smart-cube/connection';
import {toastError} from '@/util/toast';

const RECONNECT_DELAYS = [1500, 4000];

const REQUEST_DEVICE_OPTIONS: RequestDeviceOptions = {
	filters: [
		{namePrefix: 'Gi'},
		{namePrefix: 'Mi Smart Magic Cube'},
		{namePrefix: 'Hi-'},
		{namePrefix: 'GAN'},
		{namePrefix: 'Gan'},
		{namePrefix: 'gan'},
		{namePrefix: 'MG'},
		{namePrefix: 'AiCube'},
		{namePrefix: 'GoCube'},
		{namePrefix: 'Rubiks'},
		...MOYU_NAME_PREFIXES.map((namePrefix) => ({namePrefix})),
		{namePrefix: MHC_NAME_PREFIX},
		...QIYI_NAME_PREFIXES.map((namePrefix) => ({namePrefix})),

		// Giiker
		{services: ['0000aadb-0000-1000-8000-00805f9b34fb']},
		{services: ['0000aaaa-0000-1000-8000-00805f9b34fb']},
		{services: ['0000fe95-0000-1000-8000-00805f9b34fb']},

		// Gan
		{services: ['0000fff0-0000-1000-8000-00805f9b34fb']},
		{services: ['00001805-0000-1000-8000-00805f9b34fb']},
	],
	optionalServices: [
		'0000180a-0000-1000-8000-00805f9b34fb',
		'0000180f-0000-1000-8000-00805f9b34fb',
		'9fa480e0-4967-4542-9390-d343dc5d04ae',
		'00001805-0000-1000-8000-00805f9b34fb',
		'd0611e78-bbb4-4591-a5f8-487910ae4366',
		'6e400001-b5a3-f393-e0a9-e50e24dc4179',
		'f95a48e6-a721-11e9-a2a3-022ae2dbcce4',

		'battery_service',
		'generic_access',
		'device_information',
		GOCUBE_SERVICE,

		// GAN
		'0000fff0-0000-1000-8000-00805f9b34fb',
		'0000fff5-0000-1000-8000-00805f9b34fb',
		'0000fff7-0000-1000-8000-00805f9b34fb',
		'0000fff2-0000-1000-8000-00805f9b34fb',
		'0000fff3-0000-1000-8000-00805f9b34fb',
		'0000180a-0000-1000-8000-00805f9b34fb',
		'00002a23-0000-1000-8000-00805f9b34fb',
		'00002a28-0000-1000-8000-00805f9b34fb',
		'8653000a-43e6-47b7-9cb0-5fc21d4ae340',
		'00000010-0000-fff7-fff6-fff5fff4fff0',

		'00001805-0000-1000-8000-00805f9b34fb',

		MOYU32_SERVICE,
		MHC_SERVICE,
		QIYI_SERVICE,
	],
	// GAN, MoYu and QiYi cubes advertise their MAC address (needed to talk to them) in manufacturer data
	optionalManufacturerData: [...GAN_CIC_LIST, ...MOYU_CIC_LIST, ...QIYI_CIC_LIST],
};

type Attempt = {isActive: () => boolean; callbacks: SmartCubeCallbacks};
export type ReconnectHint = 'wake' | 'setup' | 'reload' | null;

function createCube(device: BluetoothDevice, callbacks: SmartCubeCallbacks) {
	const name = getCubeName(device);
	if (name.startsWith('Gi') || name.startsWith('Mi Smart Magic Cube') || name.startsWith('Hi-')) {
		return new Giiker(device, callbacks);
	}
	if (
		name.toLowerCase().startsWith('gan') ||
		name.startsWith('MG') ||
		name.startsWith('AiCube')
	) {
		return new GAN(device, callbacks);
	}
	if (name.startsWith('GoCube') || name.startsWith('Rubiks')) {
		return new Particula(device, callbacks);
	}
	if (MOYU_NAME_PREFIXES.some((prefix) => name.startsWith(prefix))) {
		return new MoYu(device, callbacks);
	}
	if (name.startsWith(MHC_NAME_PREFIX)) {
		return new MoYuMhc(device, callbacks);
	}
	if (isQiyiCube(name)) {
		return new QiYi(device, callbacks);
	}
	return null;
}

export default class Connect extends SmartCube {
	device: BluetoothDevice | null = null;
	private generation = 0;
	private reconnectController: AbortController | null = null;
	private cube: SmartCube | null = null;

	/** Starting a new attempt invalidates any earlier one, including a pending reconnect */
	private beginAttempt(): Attempt {
		this.reconnectController?.abort();
		this.reconnectController = null;

		const generation = ++this.generation;
		const isActive = () => generation === this.generation && this.callbacks.isActive();
		return {
			isActive,
			callbacks: {
				...this.callbacks,
				isActive,
				onDisconnected: () => {
					if (isActive()) {
						++this.generation;
						this.callbacks.onDisconnected();
					}
				},
			},
		};
	}

	connect = () => {
		if (!window.navigator || !window.navigator.bluetooth) {
			throw new Error();
		}

		const attempt = this.beginAttempt();
		return window.navigator.bluetooth
			.requestDevice(REQUEST_DEVICE_OPTIONS)
			.then((device) => this.startCube(device, attempt))
			.catch((error) => this.handleFailure(error, attempt));
	};

	autoReconnect = async (setHint: (hint: ReconnectHint) => void) => {
		const id = readLastCube()?.id;
		if (!id) return;
		const generation = this.generation;
		const device = await findPermittedDevice(id);
		// Skip if the user started connecting or left while looking up the device
		if (generation !== this.generation || !this.callbacks.isActive()) return;
		if (!device) {
			setHint('setup');
			return;
		}
		if (!getCubeName(device)) {
			rememberCube(null);
			setHint('reload');
			return;
		}

		const attempt = this.beginAttempt();
		const controller = new AbortController();
		this.reconnectController = controller;
		setHint('wake');

		const cancel = () => device.gatt?.disconnect();
		controller.signal.addEventListener('abort', cancel);
		try {
			for (let i = 0; attempt.isActive(); i++) {
				try {
					await connectGatt(device);
					break;
				} catch {
					if (!attempt.isActive()) return;
					const delay = RECONNECT_DELAYS[i];
					const awake = await waitForAdvertisement(device, controller.signal, delay);
					if (awake) break;
					if (!delay) return;
				}
			}
		} finally {
			controller.signal.removeEventListener('abort', cancel);
			if (attempt.isActive()) {
				this.reconnectController = null;
				setHint(null);
			}
		}

		if (!attempt.isActive()) return;
		// Reconnecting after a reload shouldn't interrupt with the solved confirmation
		const callbacks = {...attempt.callbacks, confirmSolved: async () => true};
		await this.startCube(device, {...attempt, callbacks}).catch((error) =>
			this.handleFailure(error, attempt),
		);
	};

	private startCube = async (device: BluetoothDevice, {isActive, callbacks}: Attempt) => {
		if (!isActive()) return;
		this.device = device;
		this.alertConnecting();

		const cube = createCube(device, callbacks);
		if (!cube) {
			device.gatt?.disconnect();
			if (!getCubeName(device)) {
				throw new SmartCubeConnectionError(
					"Couldn't read the cube's name. Reload the page and select your cube again.",
				);
			}
			throw new SmartCubeConnectionError("This smart cube isn't supported yet.");
		}
		this.cube = cube;

		await cube.init();
		if (isActive()) rememberCube(device);
	};

	private handleFailure = (error: unknown, {isActive}: Attempt) => {
		if (!isActive()) return;
		++this.generation;
		this.callbacks.onDisconnected();

		if (error instanceof SmartCubeConnectionError) {
			if (error.message) toastError(error.message);
		} else if (!(error instanceof DOMException && error.name === 'NotFoundError')) {
			// NotFoundError means the device picker was closed
			console.error('Smart cube connection failed', error);
			toastError("Couldn't connect to your smart cube");
		}
	};

	/** Recalibrate the connected cube's own state tracking to solved, see SmartCube.resetToSolved */
	resetCubeState = () => this.cube?.resetToSolved() ?? Promise.resolve(false);

	/** Stop auto-reconnecting to the last cube, for when the user disconnects it on purpose */
	forgetDevice = () => {
		rememberCube(null);
	};

	disconnect = () => {
		this.reconnectController?.abort();
		this.reconnectController = null;
		this.cube = null;
		++this.generation;
		if (this.callbacks.isActive()) this.callbacks.onDisconnected();
		if (!this.device) {
			return;
		}
		this.device.gatt?.disconnect();
		this.device = null;
	};
}
