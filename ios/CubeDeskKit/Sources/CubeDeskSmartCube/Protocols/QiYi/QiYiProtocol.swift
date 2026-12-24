import CubeDeskPuzzles
import Foundation

// Protocol details from csTimer (GPL-3.0) by cs0x7f and qiyi_smartcube_protocol by Flying-Toast
struct QiYiProtocol: CubeMessageProtocol {
	private enum Opcode {
		static let hello: UInt8 = 0x02
		static let stateChange: UInt8 = 0x03
		static let sync: UInt8 = 0x04
		static let state: UInt8 = 0x05
	}

	private static let faces: [CubeFace] = [.left, .right, .down, .up, .front, .back]
	private static let moveHistoryLength = 10
	private static let acknowledgeOffset = 91

	let address: MACAddress
	private var lastTimestamp: UInt32?
	private var serial = 0

	init(address: MACAddress) {
		self.address = address
	}

	func startupMessages() -> [[UInt8]] {
		let header: [UInt8] = [0x00, 0x6B, 0x01, 0x00, 0x00, 0x22, 0x06, 0x00, 0x02, 0x08, 0x00]
		return [Self.frame(header + address.bytes.reversed())]
	}

	func message(for command: SmartCubeCommand) -> [UInt8]? {
		switch command {
		case .requestFacelets, .requestBattery:
			Self.frame([Opcode.state, 0x05, 0x05, 0x05, 0x05])
		case .requestReset:
			Self.frame(
				[Opcode.sync, 0x17, 0x88, 0x8B, 0x31] + Self.encode(.solved) + [0x00, 0x00]
			)
		}
	}

	mutating func handle(_ message: [UInt8], at time: TimeInterval) -> CubeMessageOutput {
		guard message.count >= 2 else { return CubeMessageOutput() }
		if message[0] == 0xCC, message[1] == 0x10 {
			return CubeMessageOutput(events: Self.readOrientation(message).map { [.gyro($0)] } ?? [])
		}

		let length = Int(message[1])
		guard message[0] == 0xFE, length >= 9, length <= message.count else { return CubeMessageOutput() }
		let content = Array(message.prefix(length))
		guard Self.checksum(content) == 0 else { return CubeMessageOutput() }

		let timestamp = content.bigEndian32(at: 3)
		let acknowledgement = Self.frame(Array(content[2..<7]))
		var output = CubeMessageOutput()
		switch content[2] {
		case Opcode.hello:
			output.messages.append(acknowledgement)
			lastTimestamp = timestamp
		case Opcode.stateChange:
			guard content.count > Self.acknowledgeOffset else { return output }
			if content[Self.acknowledgeOffset] == 1 { output.messages.append(acknowledgement) }
			output.events += readMoves(content, timestamp: timestamp)
		case Opcode.sync, Opcode.state:
			break
		default:
			return output
		}

		guard content.count > 35 else { return output }
		if content[2] != Opcode.stateChange, let state = Self.readState(content) {
			output.events.append(.facelets(serial: serial, state: state))
		}
		output.events.append(.batteryLevel(Int(content[35])))
		return output
	}

	private mutating func readMoves(_ content: [UInt8], timestamp: UInt32) -> [SmartCubeEvent] {
		guard let lastTimestamp else { return [] }
		var moves = [(code: Int(content[34]), timestamp: timestamp)]
		for index in 1..<Self.moveHistoryLength {
			let offset = Self.acknowledgeOffset - 5 * index
			moves.append((Int(content[offset + 4]), content.bigEndian32(at: offset)))
		}
		self.lastTimestamp = timestamp

		return moves
			.prefix { (1...12).contains($0.code) && $0.timestamp > lastTimestamp }
			.reversed()
			.map { move in
				serial = (serial + 1) & 0xFF
				return .quarterTurn(
					serial: serial,
					face: Self.faces[(move.code - 1) >> 1],
					counterclockwise: move.code & 1 == 1
				)
			}
	}

	static func frame(_ content: [UInt8]) -> [UInt8] {
		let message = [0xFE, UInt8(content.count + 4)] + content
		let checksum = checksum(message)
		return message + [UInt8(checksum & 0xFF), UInt8(checksum >> 8)]
	}

	static func encode(_ state: CubeState) -> [UInt8] {
		let codes = state.faces.map { UInt8(faces.firstIndex(of: $0) ?? 0) }
		return stride(from: 0, to: codes.count, by: 2).map { codes[$0] | codes[$0 + 1] << 4 }
	}

	static func checksum(_ data: [UInt8]) -> UInt16 {
		data.reduce(0xFFFF) { checksum, byte in
			(0..<8).reduce(checksum ^ UInt16(byte)) { value, _ in
				value & 1 == 1 ? (value >> 1) ^ 0xA001 : value >> 1
			}
		}
	}

	private static func readState(_ content: [UInt8]) -> CubeState? {
		let stickers = Array(content[7..<34])
		return CubeState(
			faces: (0..<54).compactMap { index in
				let code = stickers.nibble(index)
				return code < faces.count ? faces[code] : nil
			}
		)
	}

	private static func readOrientation(_ message: [UInt8]) -> SmartCubeOrientation? {
		guard message.count >= 16, checksum(Array(message.prefix(16))) == 0 else { return nil }
		let values = [6, 8, 10, 12].map { offset in
			Double(Int16(bitPattern: UInt16(message[offset]) << 8 | UInt16(message[offset + 1])))
		}
		return SmartCubeOrientation(x: values[0], y: values[1], z: values[2], w: values[3]).normalized
	}
}
