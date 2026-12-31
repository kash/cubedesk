// Encrypted smart cube connection shared by GAN, MoYu and QiYi cubes, adapted from gan-web-bluetooth (MIT) by Andy Fedotov
import Aes128 from '@/util/smart-cube/aes';
import {watchAdvertisements} from '@/util/smart-cube/bluetooth';
import {eventHostTime, SmartCubeClock} from '@/util/smart-cube/clock';
import EventStream from '@/util/smart-cube/events';
import {parseMacAddress} from '@/util/smart-cube/mac';
import {
	SmartCubeCommand,
	SmartCubeEvent,
	SmartCubeProtocolDriver,
	SmartCubeTransport,
} from '@/util/smart-cube/protocol';

export type EncryptionKey = {key: number[]; iv: number[]};

export interface MessageEncrypter {
	encrypt(data: Uint8Array): Uint8Array<ArrayBuffer>;
	decrypt(data: Uint8Array): Uint8Array;
}

/** A connected cube that reports its moves and state as events */
export interface CubeConnection {
	/** Saved as the cube's device ID */
	readonly id: string;
	readonly events: EventStream<SmartCubeEvent>;
	/** Resolves false if the cube doesn't support the command */
	sendCubeCommand(command: SmartCubeCommand): Promise<boolean>;
	/** Stop listening without closing the Bluetooth connection */
	detach(): Promise<void>;
}

/** Web Bluetooth rejects a GATT operation while another is still in progress, so they have to run one at a time */
export class GattQueue {
	private pending: Promise<unknown> = Promise.resolve();

	run<T>(operation: () => Promise<T>): Promise<T> {
		const result = this.pending.then(operation);
		// A failed operation shouldn't block the ones after it
		this.pending = result.catch(() => {});
		return result;
	}
}

/** Connecting finds the cube far faster while actively scanning, about 2s instead of 5-10s on macOS */
export async function connectGatt(device: BluetoothDevice) {
	if (!device.gatt) throw new Error('Bluetooth GATT is unavailable for this device');
	if (device.gatt.connected) return device.gatt;
	const scan = new AbortController();
	if (typeof device.watchAdvertisements === 'function') {
		watchAdvertisements(device, scan.signal).catch(() => {});
	}
	try {
		return await device.gatt.connect();
	} finally {
		scan.abort();
	}
}

/** Resolves true once the device advertises, meaning it's awake and in range, or false if aborted */
export function waitForAdvertisement(
	device: BluetoothDevice,
	signal: AbortSignal,
	timeout?: number,
) {
	return new Promise<boolean>((resolve) => {
		const watchController = new AbortController();
		const finish = (advertised: boolean) => {
			clearTimeout(timer);
			device.removeEventListener('advertisementreceived', onAdvertisement);
			signal.removeEventListener('abort', onAbort);
			watchController.abort();
			resolve(advertised);
		};
		const onAdvertisement = () => finish(true);
		const onAbort = () => finish(false);

		if (signal.aborted) return resolve(false);
		const timer = timeout && setTimeout(() => finish(false), timeout);
		signal.addEventListener('abort', onAbort);
		device.addEventListener('advertisementreceived', onAdvertisement);
		watchAdvertisements(device, watchController.signal).catch(() => {
			if (!timer) finish(false);
		});
	});
}

/**
 * A device the browser still has permission for, so it can be reconnected without the device picker. Permissions
 * only survive a reload with Chrome's new Web Bluetooth permissions backend flag, which also enables getDevices().
 */
export async function findPermittedDevice(id: string | null) {
	if (!id || typeof navigator.bluetooth?.getDevices !== 'function') return null;

	try {
		const devices = await navigator.bluetooth.getDevices();
		return devices.find((device) => device.id === id) ?? null;
	} catch {
		return null;
	}
}

/** mac is the cube's MAC address in AA:BB:CC:DD:EE:FF format */
export type SmartCubeProtocol = {
	service: string;
	commandCharacteristic: string;
	stateCharacteristic: string;
	createEncrypter: (device: BluetoothDevice, mac: string) => MessageEncrypter;
	createDriver: (device: BluetoothDevice, mac: string) => SmartCubeProtocolDriver;
};

/**
 * GAN and MoYu messages are encrypted by running AES-128-CBC over a 16 byte chunk aligned to the start of the
 * message, then over another one aligned to the end of the message, each as a standalone single block. The key
 * is salted with the MAC address.
 */
export class SaltedCubeEncrypter implements MessageEncrypter {
	private aes: Aes128;
	private iv: Uint8Array;

	constructor({key, iv}: EncryptionKey, mac: string) {
		// MAC address bytes in reverse order are used to salt the encryption key
		const salt = mac
			.split(':')
			.map((byte) => parseInt(byte, 16))
			.reverse();
		const saltedKey = new Uint8Array(key);
		const saltedIv = new Uint8Array(iv);
		for (let i = 0; i < 6; i++) {
			saltedKey[i] = (key[i] + salt[i]) % 0xff;
			saltedIv[i] = (iv[i] + salt[i]) % 0xff;
		}
		this.aes = new Aes128(saltedKey);
		this.iv = saltedIv;
	}

	private encryptChunk(buffer: Uint8Array, offset: number) {
		const block = buffer.slice(offset, offset + 16);
		for (let i = 0; i < 16; i++) block[i] ^= this.iv[i];
		buffer.set(this.aes.encryptBlock(block), offset);
	}

	private decryptChunk(buffer: Uint8Array, offset: number) {
		const block = this.aes.decryptBlock(buffer.subarray(offset, offset + 16));
		for (let i = 0; i < 16; i++) block[i] ^= this.iv[i];
		buffer.set(block, offset);
	}

	encrypt(data: Uint8Array) {
		if (data.length < 16) throw new Error('Data must be at least 16 bytes long');
		const res = new Uint8Array(data);
		this.encryptChunk(res, 0);
		if (res.length > 16) this.encryptChunk(res, res.length - 16);
		return res;
	}

	decrypt(data: Uint8Array) {
		if (data.length < 16) throw new Error('Data must be at least 16 bytes long');
		const res = new Uint8Array(data);
		if (res.length > 16) this.decryptChunk(res, res.length - 16);
		this.decryptChunk(res, 0);
		return res;
	}
}

export class SmartCubeConnection implements SmartCubeTransport, CubeConnection {
	readonly events = new EventStream<SmartCubeEvent>();
	private queue = new GattQueue();
	private clock = new SmartCubeClock();

	constructor(
		private device: BluetoothDevice,
		readonly mac: string,
		private commandCharacteristic: BluetoothRemoteGATTCharacteristic,
		private stateCharacteristic: BluetoothRemoteGATTCharacteristic,
		private encrypter: MessageEncrypter,
		private driver: SmartCubeProtocolDriver,
	) {}

	/** Cubes are saved with their MAC address as the device ID */
	get id() {
		return this.mac;
	}

	async start() {
		this.device.addEventListener('gattserverdisconnected', this.onDisconnect);
		this.stateCharacteristic.addEventListener('characteristicvaluechanged', this.onStateUpdate);
		await this.stateCharacteristic.startNotifications();
		for (const message of this.driver.createStartupMessages?.() ?? []) {
			await this.sendCommandMessage(message);
		}
	}

	private onStateUpdate = async (notification: Event) => {
		const receivedAt = eventHostTime(notification);
		const value = this.stateCharacteristic.value;
		if (!value || value.byteLength < 16) return;

		const message = this.encrypter.decrypt(
			new Uint8Array(value.buffer, value.byteOffset, value.byteLength),
		);
		const events = await this.driver.handleStateEvent(this, message, receivedAt);
		for (const event of this.clock.stamp(events)) {
			this.events.emit(event.type === 'GYRO' ? {...event, receivedAt} : event);
		}
	};

	private onDisconnect = async () => {
		this.events.emit({type: 'DISCONNECT'});
		await this.detach();
	};

	/** Stop listening without closing the Bluetooth connection, so it can be reused with another MAC address */
	detach = async () => {
		this.device.removeEventListener('gattserverdisconnected', this.onDisconnect);
		this.stateCharacteristic.removeEventListener(
			'characteristicvaluechanged',
			this.onStateUpdate,
		);
		this.events.clear();
		await this.stateCharacteristic.stopNotifications().catch(() => {});
	};

	sendCommandMessage = (message: Uint8Array) =>
		this.queue.run(() =>
			this.commandCharacteristic.writeValue(this.encrypter.encrypt(message)),
		);

	/** Resolves false if the cube doesn't support the command */
	sendCubeCommand = async (command: SmartCubeCommand) => {
		const message = this.driver.createCommandMessage(command);
		if (!message) return false;
		await this.sendCommandMessage(message);
		return true;
	};

	disconnect = async () => {
		await this.onDisconnect();
		if (this.device.gatt?.connected) {
			this.device.gatt.disconnect();
		}
	};
}

/** Connect using whichever of the protocols the cube exposes a service for */
export async function connectSmartCube(
	device: BluetoothDevice,
	macAddress: string,
	protocols: SmartCubeProtocol[],
) {
	const mac = parseMacAddress(macAddress);
	if (!mac) throw new Error(`Invalid cube MAC address: ${macAddress}`);

	const gatt = await connectGatt(device);
	try {
		const services = await gatt.getPrimaryServices();

		for (const service of services) {
			const protocol = protocols.find((p) => p.service === service.uuid.toLowerCase());
			if (!protocol) continue;

			const conn = new SmartCubeConnection(
				device,
				mac,
				await service.getCharacteristic(protocol.commandCharacteristic),
				await service.getCharacteristic(protocol.stateCharacteristic),
				protocol.createEncrypter(device, mac),
				protocol.createDriver(device, mac),
			);
			await conn.start();
			return conn;
		}
	} catch (error) {
		gatt.disconnect();
		throw error;
	}

	// A connected cube stops advertising, so leaving it connected would hide it from the device picker
	gatt.disconnect();
	throw new Error('Unsupported smart cube model');
}
