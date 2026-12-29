import CubeDeskPuzzles
import Foundation

// Protocol details from csTimer (GPL-3.0) by cs0x7f
struct MoYu32Protocol: CubeMessageProtocol {
	private enum Opcode {
		static let info: UInt8 = 0xA1
		static let facelets: UInt8 = 0xA3
		static let battery: UInt8 = 0xA4
		static let move: UInt8 = 0xA5
		static let gyro: UInt8 = 0xAB
		static let enableGyro: UInt8 = 0xAC
	}

	private static let faces: [CubeFace] = [.front, .back, .up, .down, .left, .right]
	private static let faceStarts = [2, 5, 0, 3, 4, 1].map { 8 + $0 * 24 }
	private static let moveHistoryLength = 5
	private static let messageLength = 20

	private var lastSerial: Int?

	func message(for command: SmartCubeCommand) -> [UInt8]? {
		switch command {
		case .requestFacelets: Self.request(Opcode.facelets)
		case .requestBattery: Self.request(Opcode.battery)
		case .requestReset: nil
		}
	}

	func startupMessages() -> [[UInt8]] {
		let burst = [Opcode.info, Opcode.facelets, Opcode.battery].map { Self.request($0) }
		return burst + burst + [Self.request(Opcode.enableGyro, 0x00, 0x01)]
	}

	mutating func handle(_ message: [UInt8], at time: TimeInterval) -> CubeMessageOutput {
		let reader = BitReader(bytes: message)
		switch message.first {
		case Opcode.facelets:
			guard let state = Self.readState(reader) else { break }
			let serial = reader.bits(152, 8)
			lastSerial = lastSerial ?? serial
			return CubeMessageOutput(events: [.facelets(serial: serial, state: state)])
		case Opcode.battery:
			return CubeMessageOutput(events: [.batteryLevel(reader.bits(8, 8))])
		case Opcode.move:
			return CubeMessageOutput(events: readMoves(reader))
		case Opcode.gyro:
			return CubeMessageOutput(events: [.gyro(Self.readOrientation(reader))])
		default:
			break
		}
		return CubeMessageOutput()
	}

	private mutating func readMoves(_ reader: BitReader) -> [SmartCubeEvent] {
		guard let lastSerial else { return [] }
		let serial = reader.bits(88, 8)
		let count = min((serial - lastSerial) & 0xFF, Self.moveHistoryLength)
		self.lastSerial = serial

		return (0..<count).reversed().compactMap { index in
			let code = reader.bits(96 + 5 * index, 5)
			guard code < 12 else { return nil }
			return .quarterTurn(
				serial: (serial - index) & 0xFF,
				face: Self.faces[code >> 1],
				counterclockwise: code & 1 == 1
			)
		}
	}

	private static func request(_ bytes: UInt8...) -> [UInt8] {
		[UInt8](padding: bytes, to: messageLength)
	}

	private static func readState(_ reader: BitReader) -> CubeState? {
		var stickers: [CubeFace] = []
		for (face, start) in zip(CubeFace.allCases, faceStarts) {
			for index in 0..<8 {
				if index == 4 { stickers.append(face) }
				let color = reader.bits(start + index * 3, 3)
				guard color < faces.count else { return nil }
				stickers.append(faces[color])
			}
		}
		return CubeState(faces: stickers)
	}

	private static func readOrientation(_ reader: BitReader) -> SmartCubeOrientation {
		let values = [1, 5, 9, 13].map { offset in
			Double(Int32(truncatingIfNeeded: reader.littleEndian(offset * 8, byteCount: 4)))
		}
		return SmartCubeOrientation(x: values[1], y: values[3], z: -values[2], w: values[0]).normalized
	}
}
