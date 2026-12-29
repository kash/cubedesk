import {readMacAddress} from '@/util/smart-cube/mac';

export const QIYI_CIC_LIST = [0x0504];

/** The MAC address is in the first 6 bytes of QiYi manufacturer data */
export function readQiyiMacAddress(device: BluetoothDevice) {
	return readMacAddress(device, QIYI_CIC_LIST, 6);
}

export function crc16modbus(data: Uint8Array) {
	let crc = 0xffff;
	for (const byte of data) {
		crc ^= byte;
		for (let i = 0; i < 8; i++) {
			crc = crc & 1 ? (crc >> 1) ^ 0xa001 : crc >> 1;
		}
	}
	return crc;
}
