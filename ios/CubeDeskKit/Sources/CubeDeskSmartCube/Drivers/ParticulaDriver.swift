import CubeDeskPuzzles
import Foundation

struct ParticulaDriver: SmartCubeDriver {
	static let service = "6e400001-b5a3-f393-e0a9-e50e24dcca9e"
	static let command = GATTCharacteristic(
		service: service, id: "6e400002-b5a3-f393-e0a9-e50e24dcca9e"
	)
	static let state = GATTCharacteristic(
		service: service, id: "6e400003-b5a3-f393-e0a9-e50e24dcca9e"
	)

	private static let batteryRequest: UInt8 = 50
	private static let stateRequest: UInt8 = 51
	private static let faces: [CubeFace] = [.back, .front, .up, .down, .right, .left]

	let batteryInterval: Duration? = .seconds(10)

	private var serial = 0

	mutating func start() -> [GATTOperation] {
		[.subscribe(Self.state), .write(Self.command, [Self.stateRequest])]
	}

	mutating func operations(for command: SmartCubeCommand) -> [GATTOperation]? {
		switch command {
		case .requestBattery: [.write(Self.command, [Self.batteryRequest])]
		case .requestFacelets, .requestReset: nil
		}
	}

	mutating func receive(
		_ data: [UInt8],
		from characteristic: GATTCharacteristic,
		at time: TimeInterval
	) -> SmartCubeDriverOutput {
		guard
			characteristic == Self.state, data.count >= 6, data[0] == 0x2A,
			data.suffix(2) == [0x0D, 0x0A]
		else { return SmartCubeDriverOutput() }

		switch data[2] {
		case 1:
			return SmartCubeDriverOutput(events: readMoves(data[3..<(data.count - 3)]))
		case 5:
			return SmartCubeDriverOutput(events: [.batteryLevel(Int(data[3]))])
		default:
			return SmartCubeDriverOutput()
		}
	}

	private mutating func readMoves(_ payload: ArraySlice<UInt8>) -> [SmartCubeEvent] {
		stride(from: payload.startIndex, to: payload.endIndex, by: 2).compactMap { index in
			let code = Int(payload[index])
			guard code >> 1 < Self.faces.count else { return nil }
			serial = (serial + 1) & 0xFF
			return .quarterTurn(
				serial: serial, face: Self.faces[code >> 1], counterclockwise: code & 1 == 1
			)
		}
	}
}
