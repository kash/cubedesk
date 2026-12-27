import {customAlphabet} from 'nanoid';

const LOWER_ALPHABET = 'abcdefghijklmnopqrstuvwxyz';
const UPPER_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const NUMBER_ALPHABET = '0123456789';

export const generateRandomCode = customAlphabet(UPPER_ALPHABET + NUMBER_ALPHABET, 6);
export const generateRandomString = customAlphabet(LOWER_ALPHABET + NUMBER_ALPHABET, 10);
export const generateId = customAlphabet(UPPER_ALPHABET + LOWER_ALPHABET + NUMBER_ALPHABET, 8);

export function generateUUID() {
	const bytes = crypto.getRandomValues(new Uint8Array(16));
	bytes[6] = (bytes[6] & 0x0f) | 0x40;
	bytes[8] = (bytes[8] & 0x3f) | 0x80;
	const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
	return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
