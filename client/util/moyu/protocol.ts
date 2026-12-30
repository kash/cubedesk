// Protocol driver for MoYu smart cubes, protocol details from csTimer (GPL-3.0) by cs0x7f
import {
	batteryEvent,
	BitReader,
	commandMessage,
	FACES,
	moveEvent,
	SmartCubeCommand,
	SmartCubeEvent,
	SmartCubeProtocolDriver,
	SmartCubeTransport,
} from '@/util/smart-cube/protocol';
import {SmartPuzzle} from '@/util/smart-cube/puzzle';
import Cube from 'cubejs';

// Face order MoYu uses for both facelet colors and move codes
const MOYU_FACES = 'FBUDLR';
const PACKETS = {
	'333': {stickers: [0, 1, 2, 3, 5, 6, 7, 8], moves: MOYU_FACES, history: 5, codeBits: 5},
	'222': {stickers: [0, 2, 6, 8], moves: 'FUR', history: 6, codeBits: 3},
};
const OPCODE_INFO = 0xa1;
const OPCODE_FACELETS = 0xa3;
const OPCODE_BATTERY = 0xa4;
const OPCODE_MOVE = 0xa5;
const OPCODE_GYRO = 0xab;
const OPCODE_GYRO_ENABLE = 0xac;

function readFacelets(msg: BitReader, stickers: number[]) {
	const state = Array.from({length: 54}, (_, i) => FACES[Math.floor(i / 9)]);
	let offset = 8;
	for (const face of MOYU_FACES) {
		const start = FACES.indexOf(face) * 9;
		for (const sticker of stickers) {
			const color = MOYU_FACES[msg.bits(offset, 3)];
			if (!color) return null;
			state[start + sticker] = color;
			offset += 3;
		}
	}

	const facelets = state.join('');
	const cube = Cube.fromString(facelets);
	if (
		cube.asString() !== facelets ||
		new Set(cube.cp).size !== 8 ||
		new Set(cube.ep).size !== 12 ||
		cube.co.reduce((sum, twist) => sum + twist, 0) % 3 !== 0 ||
		cube.eo.reduce((sum, flip) => sum + flip, 0) % 2 !== 0
	) {
		return null;
	}
	return {facelets, serial: msg.bits(offset, 8)};
}

/** Orientation quaternion as four little endian 32 bit integers in w, x, y, z order, scaled by 2^30 */
function gyroEvent(message: Uint8Array): SmartCubeEvent {
	const view = new DataView(message.buffer, message.byteOffset, message.byteLength);
	const [w, x, y, z] = [1, 5, 9, 13].map((offset) => view.getInt32(offset, true) / 2 ** 30);
	const length = Math.hypot(w, x, y, z) || 1;
	// MoYu axes point to R, B and U like GAN's, swap them to point to R, U and F
	return {
		type: 'GYRO',
		orientation: {w: w / length, x: x / length, y: z / length, z: -y / length},
	};
}

/**
 * MoYu32 protocol: WeiLong V10 AI and V11 AI. 20 byte messages with the opcode in the first byte, encrypted the
 * same way as GAN Gen2 with a different key.
 */
export class Moyu32ProtocolDriver implements SmartCubeProtocolDriver {
	private lastSerial = -1;
	private lastMoveAt = 0;

	constructor(private puzzle: SmartPuzzle = '333') {}

	createCommandMessage(command: SmartCubeCommand) {
		// There's no known command to reset the cube's state to solved
		const opcodes: Partial<Record<SmartCubeCommand, number>> = {
			REQUEST_FACELETS: OPCODE_FACELETS,
			REQUEST_BATTERY: OPCODE_BATTERY,
		};
		const opcode = opcodes[command];
		return opcode === undefined ? null : commandMessage(20, [opcode]);
	}

	/**
	 * Some cubes, like the WeiLong V11 AI, stay silent until they get the info, facelets and battery requests
	 * twice. Gyro notifications are off until enabled.
	 */
	createStartupMessages() {
		const burst = [OPCODE_INFO, OPCODE_FACELETS, OPCODE_BATTERY].map((opcode) =>
			commandMessage(20, [opcode]),
		);
		return [...burst, ...burst, commandMessage(20, [OPCODE_GYRO_ENABLE, 0x00, 0x01])];
	}

	async handleStateEvent(conn: SmartCubeTransport, message: Uint8Array) {
		const events: SmartCubeEvent[] = [];
		if (message.length !== 20) return events;
		const msg = new BitReader(message);
		const {stickers, moves, history, codeBits} = PACKETS[this.puzzle];

		switch (msg.bits(0, 8)) {
			case OPCODE_FACELETS: {
				const state = readFacelets(msg, stickers);
				if (!state) break;
				const {facelets, serial} = state;
				if (this.lastSerial === -1) this.lastSerial = serial;
				events.push({type: 'FACELETS', serial, facelets});
				break;
			}
			case OPCODE_BATTERY:
				events.push(batteryEvent(msg.bits(8, 8)));
				break;
			case OPCODE_MOVE: {
				// Moves are only accepted after the first facelets event
				if (this.lastSerial === -1) break;
				const serialOffset = 8 + history * 16;
				const serial = msg.bits(serialOffset, 8);
				// Moves are listed newest first, so recently missed moves are recovered too
				const delta = (serial - this.lastSerial) & 0xff;
				if (!delta || delta >= 128) break;
				if (delta > history) {
					await conn.disconnect();
					break;
				}
				const gaps = Array.from({length: delta}, (_, i) => msg.bits(8 + 16 * i, 16));
				const duration = gaps.reduce((sum, gap) => sum + gap, 0);
				const now = Date.now();
				let completedAt = this.lastMoveAt;
				if (Math.abs(now - completedAt - duration) > 2000) {
					completedAt = Math.max(completedAt, now - duration);
				}
				for (let i = delta - 1; i >= 0; i--) {
					const code = msg.bits(serialOffset + 8 + codeBits * i, codeBits);
					if (code >= moves.length * 2) return [];
					const face = FACES.indexOf(moves[code >> 1]);
					completedAt += gaps[i];
					events.push({...moveEvent((serial - i) & 0xff, face, code & 1), completedAt});
				}
				this.lastMoveAt = completedAt;
				this.lastSerial = serial;
				break;
			}
			case OPCODE_GYRO:
				events.push(gyroEvent(message));
				break;
		}

		return events;
	}
}
