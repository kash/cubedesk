import Foundation

// Adapted from gan-web-bluetooth (MIT) by Andy Fedotov
struct GanGen3Protocol: CubeMessageProtocol {
	private static let faceletLayout = GanFormat.FaceletLayout(
		cornerPermutation: 40, cornerOrientation: 61, edgePermutation: 77, edgeOrientation: 121
	)

	private var moves = GanMoveBuffer(messageLength: 16, historyCommand: [0x68, 0x03])

	func message(for command: SmartCubeCommand) -> [UInt8]? {
		let bytes: [UInt8] = switch command {
		case .requestFacelets: [0x68, 0x01]
		case .requestBattery: [0x68, 0x07]
		case .requestReset: [0x68, 0x05] + GanFormat.solvedState
		}
		return [UInt8](padding: bytes, to: 16)
	}

	mutating func handle(_ message: [UInt8], at time: TimeInterval) -> CubeMessageOutput {
		let reader = BitReader(bytes: message)
		let dataLength = reader.bits(16, 8)
		guard reader.bits(0, 8) == 0x55, dataLength != 0 else { return CubeMessageOutput() }

		switch reader.bits(8, 8) {
		case 0x01:
			return moves.handleMove(
				serial: reader.littleEndian(56, byteCount: 2),
				faceMask: reader.bits(74, 6),
				direction: reader.bits(72, 2),
				at: time
			)
		case 0x06:
			return moves.handleHistory(
				reader, startBit: 32, startSerial: reader.bits(24, 8), count: (dataLength - 1) * 2
			)
		case 0x02:
			return moves.handleFacelets(
				serial: reader.littleEndian(24, byteCount: 2),
				state: GanFormat.readState(reader, layout: Self.faceletLayout),
				at: time
			)
		case 0x10:
			return CubeMessageOutput(events: [.batteryLevel(reader.bits(24, 8))])
		case 0x11:
			return CubeMessageOutput(disconnects: true)
		default:
			return CubeMessageOutput()
		}
	}
}
