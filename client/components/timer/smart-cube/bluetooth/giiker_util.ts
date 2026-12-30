import {GIIKER_FACES, GiikerState, readGiikerReport} from '@/util/giiker/protocol';
import {eventHostTime, hostToWallClock} from '@/util/smart-cube/clock';
import EventStream from '@/util/smart-cube/events';

const SERVICE_UUID = '0000aadb-0000-1000-8000-00805f9b34fb';
const CHARACTERISTIC_UUID = '0000aadc-0000-1000-8000-00805f9b34fb';

const SYSTEM_SERVICE_UUID = '0000aaaa-0000-1000-8000-00805f9b34fb';
const SYSTEM_READ_UUID = '0000aaab-0000-1000-8000-00805f9b34fb';
const SYSTEM_WRITE_UUID = '0000aaac-0000-1000-8000-00805f9b34fb';

// face indices
const B = 0;
const D = 1;
const L = 2;
const U = 3;
const R = 4;
const F = 5;

// color indices
const b = 0;
const y = 1;
const o = 2;
const w = 3;
const r = 4;
const g = 5;

const colors = ['blue', 'yellow', 'orange', 'white', 'red', 'green'];

const cornerColors = [
	[y, r, g],
	[r, w, g],
	[w, o, g],
	[o, y, g],
	[r, y, b],
	[w, r, b],
	[o, w, b],
	[y, o, b],
];

const cornerLocations = [
	[D, R, F],
	[R, U, F],
	[U, L, F],
	[L, D, F],
	[R, D, B],
	[U, R, B],
	[L, U, B],
	[D, L, B],
];

const edgeLocations = [
	[F, D],
	[F, R],
	[F, U],
	[F, L],
	[D, R],
	[U, R],
	[U, L],
	[D, L],
	[B, D],
	[B, R],
	[B, U],
	[B, L],
];

const edgeColors = [
	[g, y],
	[g, r],
	[g, w],
	[g, o],
	[y, r],
	[w, r],
	[w, o],
	[y, o],
	[b, y],
	[b, r],
	[b, w],
	[b, o],
];

type Piece = {position: string[]; colors: string[]};

export default class GiikerUtil {
	readonly connected = new EventStream<BluetoothRemoteGATTServer>();
	readonly disconnected = new EventStream<void>();
	readonly moves = new EventStream<{move: string; receivedAt: number}>();
	private _state: GiikerState;
	private _systemService: BluetoothRemoteGATTService;

	constructor(private _device: BluetoothDevice) {}

	async connect() {
		if (!this._device.gatt) throw new Error('Bluetooth GATT is unavailable for this device');
		const server = await this._device.gatt.connect();
		const service = await server.getPrimaryService(SERVICE_UUID);
		const characteristic = await service.getCharacteristic(CHARACTERISTIC_UUID);
		await characteristic.startNotifications();
		const report = readGiikerReport(await characteristic.readValue());
		if (!report) {
			server.disconnect();
			throw new Error('Invalid GiiKER state');
		}
		this._state = report.state;

		const onReport = (notification: Event) => {
			const receivedAt = hostToWallClock(eventHostTime(notification));
			if (!characteristic.value) return;
			const next = readGiikerReport(characteristic.value);
			if (!next) return;

			this._state = next.state;
			if (next.move) this.moves.emit({move: next.move, receivedAt});
		};
		characteristic.addEventListener('characteristicvaluechanged', onReport);
		try {
			this._systemService = await server.getPrimaryService(SYSTEM_SERVICE_UUID);
		} catch (error) {
			characteristic.removeEventListener('characteristicvaluechanged', onReport);
			server.disconnect();
			throw error;
		}

		const connected = setTimeout(() => this.connected.emit(server), 250);
		this._device.addEventListener(
			'gattserverdisconnected',
			() => {
				clearTimeout(connected);
				characteristic.removeEventListener('characteristicvaluechanged', onReport);
				this.disconnected.emit();
			},
			{once: true},
		);
	}

	/**
	 * Disconnects from the GiiKER cube. Will fire the `disconnected` event once done.
	 */
	disconnect() {
		this._device.gatt?.disconnect();
	}

	/**
	 * Returns a promise that will resolve to the battery level
	 */
	async getBatteryLevel() {
		const readCharacteristic = await this._systemService.getCharacteristic(SYSTEM_READ_UUID);
		const writeCharacteristic = await this._systemService.getCharacteristic(SYSTEM_WRITE_UUID);
		await readCharacteristic.startNotifications();

		return new Promise<number>((resolve, reject) => {
			const listener = () => {
				const value = readCharacteristic.value;
				if (!value || value.byteLength < 2) return;
				readCharacteristic.removeEventListener('characteristicvaluechanged', listener);
				readCharacteristic.stopNotifications();
				resolve(value.getUint8(1));
			};
			readCharacteristic.addEventListener('characteristicvaluechanged', listener);
			writeCharacteristic.writeValue(Uint8Array.of(0xb5)).catch((error) => {
				readCharacteristic.removeEventListener('characteristicvaluechanged', listener);
				reject(error);
			});
		});
	}

	/**
	 * Returns the current state of the cube as arrays of corners and edges.
	 *
	 * Example how to interpret the state:
	 *
	 * Corner:
	 * ```
	 *   {
	 *     position: ['D', 'R', 'F'],
	 *     colors: ['yellow', 'red', 'green']
	 *   }
	 * ```
	 * The corner in position DRF has the colors yellow on D, red on R and green ON F.
	 *
	 * Edge:
	 * ```
	 *   {
	 *     position: ['F', 'U'],
	 *     colors: ['green', 'white']
	 *   }
	 * ```
	 * The edge in position FU has the colors green on F and white on U.
	 */
	get state() {
		const state: {corners: Piece[]; edges: Piece[]} = {
			corners: [],
			edges: [],
		};

		this._state.cornerPositions.forEach((cp, index) => {
			const mappedColors = this._mapCornerColors(
				cornerColors[cp - 1],
				this._state.cornerOrientations[index],
				index,
			);
			state.corners.push({
				position: cornerLocations[index].map((f) => GIIKER_FACES[f]),
				colors: mappedColors.map((c) => colors[c]),
			});
		});
		this._state.edgePositions.forEach((ep, index) => {
			const mappedColors = this._mapEdgeColors(
				edgeColors[ep - 1],
				this._state.edgeOrientations[index],
			);
			state.edges.push({
				position: edgeLocations[index].map((f) => GIIKER_FACES[f]),
				colors: mappedColors.map((c) => colors[c]),
			});
		});
		return state;
	}

	/**
	 * Returns the current state of the cube as a string compatible with cubejs.
	 *
	 * See https://github.com/ldez/cubejs#cubefromstringstr
	 */
	get stateString() {
		const cornerFaceIndices = [
			[29, 15, 26],
			[9, 8, 20],
			[6, 38, 18],
			[44, 27, 24],
			[17, 35, 51],
			[2, 11, 45],
			[36, 0, 47],
			[33, 42, 53],
		];

		const edgeFaceIndices = [
			[25, 28],
			[23, 12],
			[19, 7],
			[21, 41],
			[32, 16],
			[5, 10],
			[3, 37],
			[30, 43],
			[52, 34],
			[48, 14],
			[46, 1],
			[50, 39],
		];

		const colorFaceMapping: Record<string, string> = {
			blue: 'B',
			yellow: 'D',
			orange: 'L',
			white: 'U',
			red: 'R',
			green: 'F',
		};

		const state = this.state;
		const faces: string[] = [];

		state.corners.forEach((corner, cornerIndex) => {
			corner.position.forEach((face, faceIndex) => {
				faces[cornerFaceIndices[cornerIndex][faceIndex]] =
					colorFaceMapping[corner.colors[faceIndex]];
			});
		});

		state.edges.forEach((edge, edgeIndex) => {
			edge.position.forEach((face, faceIndex) => {
				faces[edgeFaceIndices[edgeIndex][faceIndex]] =
					colorFaceMapping[edge.colors[faceIndex]];
			});
		});

		faces[4] = 'U';
		faces[13] = 'R';
		faces[22] = 'F';
		faces[31] = 'D';
		faces[40] = 'L';
		faces[49] = 'B';

		return faces.join('');
	}

	private _mapCornerColors(colors: number[], orientation: number, position: number) {
		const actualColors: number[] = [];

		if (orientation !== 3) {
			if (position === 0 || position === 2 || position === 5 || position === 7) {
				orientation = 3 - orientation;
			}
		}

		switch (orientation) {
			case 1:
				actualColors[0] = colors[1];
				actualColors[1] = colors[2];
				actualColors[2] = colors[0];
				break;
			case 2:
				actualColors[0] = colors[2];
				actualColors[1] = colors[0];
				actualColors[2] = colors[1];
				break;
			case 3:
				actualColors[0] = colors[0];
				actualColors[1] = colors[1];
				actualColors[2] = colors[2];
				break;
		}

		return actualColors;
	}

	private _mapEdgeColors(colors: number[], orientation: boolean) {
		const actualColors = [...colors];
		if (orientation) {
			actualColors.reverse();
		}
		return actualColors;
	}
}
