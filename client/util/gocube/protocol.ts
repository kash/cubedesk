import {FACES} from '@/util/smart-cube/protocol';

const COLORS = 'BFUDRL';
const TURNS = ['B', "B'", 'F', "F'", 'U', "U'", 'D', "D'", 'R', "R'", 'L', "L'"];

type GoCubeReport =
	| {type: 'turns'; moves: string[]}
	| {type: 'state'; facelets: string}
	| {type: 'battery'; percent: number};

function readState(payload: Uint8Array): GoCubeReport | null {
	if (payload.length !== 60) return null;

	const stickers = Array.from(payload.subarray(0, 54), (value) => COLORS[value]);
	for (const face of FACES) {
		if (stickers.filter((color) => color === face).length !== 9) return null;
	}

	let facelets = '';
	for (const face of FACES) {
		const start = COLORS.indexOf(face) * 9;
		const [center, nw, n, ne, e, se, s, sw, w] = stickers.slice(start, start + 9);
		if (center !== face) return null;
		switch (face) {
			case 'U':
				facelets += [ne, e, se, n, center, s, nw, w, sw].join('');
				break;
			case 'D':
				facelets += [sw, w, nw, s, center, n, se, e, ne].join('');
				break;
			default:
				facelets += [nw, n, ne, w, center, e, sw, s, se].join('');
		}
	}
	return {type: 'state', facelets};
}

export function readGoCubeReport(view: DataView): GoCubeReport | null {
	const bytes = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
	if (bytes.length < 7 || bytes[0] !== 0x2a) return null;
	const length = bytes[1];
	if (length + 2 !== bytes.length || bytes[length] !== 13 || bytes[length + 1] !== 10) {
		return null;
	}

	const checksum = bytes.subarray(0, length - 1).reduce((sum, byte) => sum + byte, 0);
	if (checksum % 256 !== bytes[length - 1]) return null;

	const payload = bytes.subarray(3, length - 1);
	switch (bytes[2]) {
		case 0x01: {
			if (payload.length % 2) return null;
			const moves: string[] = [];
			for (let i = 0; i < payload.length; i += 2) {
				const move = TURNS[payload[i]];
				if (!move) return null;
				moves.push(move);
			}
			return {type: 'turns', moves};
		}
		case 0x02:
			return readState(payload);
		case 0x05:
			if (payload.length !== 1 || payload[0] > 100) return null;
			return {type: 'battery', percent: payload[0]};
		default:
			return null;
	}
}
