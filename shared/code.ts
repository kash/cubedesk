import {customAlphabet} from 'nanoid';

const LOWER_ALPHABET = 'abcdefghijklmnopqrstuvwxyz';
const UPPER_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const NUMBER_ALPHABET = '0123456789';

const nanoCustom = customAlphabet(`${UPPER_ALPHABET}${LOWER_ALPHABET}${NUMBER_ALPHABET}`, 8);

export function generateRandomCode(length: number): string {
	const result: string[] = [];
	const characters = `${UPPER_ALPHABET}${NUMBER_ALPHABET}`;
	const charactersLength = characters.length;
	for (let i = 0; i < length; i++) {
		result.push(characters.charAt(Math.floor(Math.random() * charactersLength)));
	}
	return result.join('');
}

export function generateRandomString(length: number): string {
	const result: string[] = [];
	const characters = `${LOWER_ALPHABET}${NUMBER_ALPHABET}`;
	const charactersLength = characters.length;
	for (let i = 0; i < length; i++) {
		result.push(characters.charAt(Math.floor(Math.random() * charactersLength)));
	}
	return result.join('');
}

export function generateId(length: number = 8) {
	return nanoCustom(length);
}

export function generateUUID() {
	const bytes = crypto.getRandomValues(new Uint8Array(16));
	bytes[6] = (bytes[6] & 0x0f) | 0x40;
	bytes[8] = (bytes[8] & 0x3f) | 0x80;
	const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
	return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
