import CubeDeskPuzzles
import Foundation

// Adapted from gan-web-bluetooth (MIT) by Andy Fedotov
struct GanGen2Protocol: CubeMessageProtocol {
	private static let faceletLayout = GanFormat.FaceletLayout(
		cornerPermutation: 12, cornerOrientation: 33, edgePermutation: 47, edgeOrientation: 91
	)

	private var lastSerial: Int?

	func message(for command: SmartCubeCommand) -> [UInt8]? {
		let bytes: [UInt8] = switch command {
		case .requestFacelets: [0x04]
		case .requestBattery: [0x09]
		case .requestReset: [0x0A] + GanFormat.solvedState
		}
		return [UInt8](padding: bytes, to: 20)
	}

	mutating func handle(_ message: [UInt8], at time: TimeInterval) -> CubeMessageOutput {
		let reader = BitReader(bytes: message)
		switch reader.bits(0, 4) {
		case 0x01:
			return CubeMessageOutput(events: [.gyro(GanFormat.readOrientation(reader, at: 4))])
		case 0x02:
			return CubeMessageOutput(events: readMoves(reader))
		case 0x04:
			guard let state = GanFormat.readState(reader, layout: Self.faceletLayout) else { break }
			let serial = reader.bits(4, 8)
			lastSerial = lastSerial ?? serial
			return CubeMessageOutput(events: [.facelets(serial: serial, state: state)])
		case 0x09:
			return CubeMessageOutput(events: [.batteryLevel(reader.bits(8, 8))])
		case 0x0D:
			return CubeMessageOutput(disconnects: true)
		default:
			break
		}
		return CubeMessageOutput()
	}

	private mutating func readMoves(_ reader: BitReader) -> [SmartCubeEvent] {
		guard let lastSerial else { return [] }
		let serial = reader.bits(4, 8)
		let count = min((serial - lastSerial) & 0xFF, 7)
		self.lastSerial = serial

		return (0..<count).reversed().compactMap { index in
			guard let face = CubeFace(rawValue: reader.bits(12 + 5 * index, 4)) else { return nil }
			return .quarterTurn(
				serial: (serial - index) & 0xFF,
				face: face,
				counterclockwise: reader.bits(16 + 5 * index, 1) == 1
			)
		}
	}
}
