import {BitReader} from '@/util/smart-cube/protocol';

export const GIIKER_FACES = 'BDLURF';

export type GiikerState = {
	cornerPositions: number[];
	cornerOrientations: number[];
	edgePositions: number[];
	edgeOrientations: boolean[];
};

const REPORT_KEY = [
	176, 81, 104, 224, 86, 137, 237, 119, 38, 26, 193, 161, 210, 126, 150, 81, 93, 13, 236, 249, 89,
	235, 88, 24, 113, 81, 214, 131, 130, 199, 2, 169,
];

function latestMove(code: number) {
	const face = GIIKER_FACES[(code >> 4) - 1];
	if (!face) return null;

	switch (code & 15) {
		case 1:
		case 2:
			return face;
		case 3:
		case 9:
			return face + "'";
		default:
			return null;
	}
}

export function readGiikerReport(view: DataView) {
	if (view.byteLength < 20) return null;

	const payload = new Uint8Array(view.buffer, view.byteOffset, 17).slice();
	if (view.getUint8(18) === 0xa7) {
		const selector = view.getUint8(19);
		for (const start of [selector >> 4, selector & 15]) {
			for (let i = 0; i < payload.length; i++) payload[i] += REPORT_KEY[start + i];
		}
	}

	const reader = new BitReader(payload);
	const pieces = (bit: number, count: number) =>
		Array.from({length: count}, (_, i) => reader.bits(bit + i * 4, 4));
	const state: GiikerState = {
		cornerPositions: pieces(0, 8),
		cornerOrientations: pieces(32, 8),
		edgePositions: pieces(64, 12),
		edgeOrientations: Array.from({length: 12}, (_, i) => reader.bits(112 + i, 1) === 1),
	};
	if (
		state.cornerPositions.some((id) => id < 1 || id > 8) ||
		state.cornerOrientations.some((twist) => twist < 1 || twist > 3) ||
		state.edgePositions.some((id) => id < 1 || id > 12)
	) {
		return null;
	}

	return {state, move: latestMove(payload[16])};
}
