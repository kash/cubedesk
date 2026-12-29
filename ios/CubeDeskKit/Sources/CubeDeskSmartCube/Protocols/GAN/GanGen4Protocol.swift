import Foundation

// Adapted from gan-web-bluetooth (MIT) by Andy Fedotov
struct GanGen4Protocol: CubeMessageProtocol {
	private static let faceletLayout = GanFormat.FaceletLayout(
		cornerPermutation: 32, cornerOrientation: 53, edgePermutation: 69, edgeOrientation: 113
	)

	let cornersOnly: Bool
	private var moves = GanMoveBuffer(messageLength: 20, historyCommand: [0xD1, 0x04])

	init(cornersOnly: Bool = false) {
		self.cornersOnly = cornersOnly
	}

	func message(for command: SmartCubeCommand) -> [UInt8]? {
		let bytes: [UInt8] = switch command {
		case .requestFacelets: [0xDD, 0x04, 0x00, 0xED, 0x00, 0x00]
		case .requestBattery: [0xDD, 0x04, 0x00, 0xEF, 0x00, 0x00]
		case .requestReset: [0xD2, 0x0D] + GanFormat.solvedState
		}
		return [UInt8](padding: bytes, to: 20)
	}

	mutating func handle(_ message: [UInt8], at time: TimeInterval) -> CubeMessageOutput {
		let reader = BitReader(bytes: message)
		let dataLength = reader.bits(8, 8)

		switch reader.bits(0, 8) {
		case 0x01:
			return moves.handleMove(
				serial: reader.littleEndian(48, byteCount: 2),
				faceMask: reader.bits(66, 6),
				direction: reader.bits(64, 2),
				at: time
			)
		case 0xD1:
			return moves.handleHistory(
				reader, startBit: 24, startSerial: reader.bits(16, 8), count: (dataLength - 1) * 2
			)
		case 0xED:
			return moves.handleFacelets(
				serial: reader.littleEndian(16, byteCount: 2),
				state: GanFormat.readState(reader, layout: Self.faceletLayout, cornersOnly: cornersOnly),
				at: time
			)
		case 0xEC:
			return CubeMessageOutput(events: [.gyro(GanFormat.readOrientation(reader, at: 16))])
		case 0xEF:
			return CubeMessageOutput(events: [.batteryLevel(reader.bits(8 + dataLength * 8, 8))])
		case 0xEA:
			return CubeMessageOutput(disconnects: true)
		default:
			return CubeMessageOutput()
		}
	}
}
