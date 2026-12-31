const LAST_CUBE_KEY = 'smart_cube_last_device';
const LEGACY_ID_KEY = 'smart_cube_last_device_id';

type CubeIdentity = {id: string; name: string};

export function readLastCube(): CubeIdentity | null {
	try {
		const saved = localStorage.getItem(LAST_CUBE_KEY);
		if (saved) {
			const cube = JSON.parse(saved);
			if (typeof cube?.id === 'string' && typeof cube.name === 'string') return cube;
		}
		const id = localStorage.getItem(LEGACY_ID_KEY);
		return id ? {id, name: ''} : null;
	} catch {
		return null;
	}
}

export function getCubeName(device: BluetoothDevice) {
	if (device.name) return device.name;
	const saved = readLastCube();
	return saved?.id === device.id ? saved.name : '';
}

export function rememberCube(device: BluetoothDevice | null) {
	try {
		if (device) {
			const cube = {id: device.id, name: getCubeName(device)};
			localStorage.setItem(LAST_CUBE_KEY, JSON.stringify(cube));
		} else {
			localStorage.removeItem(LAST_CUBE_KEY);
		}
		localStorage.removeItem(LEGACY_ID_KEY);
	} catch {
		return;
	}
}

export function watchAdvertisements(device: BluetoothDevice, signal: AbortSignal) {
	try {
		return Promise.resolve(device.watchAdvertisements({signal}));
	} catch (error) {
		return Promise.reject(error);
	}
}

export async function isBluetoothAvailable() {
	if (!navigator.bluetooth) return false;
	if (typeof navigator.bluetooth.getAvailability !== 'function') return true;
	return navigator.bluetooth.getAvailability().catch(() => false);
}
