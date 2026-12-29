import CubeDeskPuzzles
import Foundation

struct ParticulaDriver: SmartCubeDriver {
	static let service = "6e400001-b5a3-f393-e0a9-e50e24dcca9e"
	private static let commands = GATTCharacteristic(
		service: service, id: "6e400002-b5a3-f393-e0a9-e50e24dcca9e"
	)
	private static let reports = GATTCharacteristic(
		service: service, id: "6e400003-b5a3-f393-e0a9-e50e24dcca9e"
	)
	private static let faces: [CubeFace] = [.back, .front, .up, .down, .right, .left]

	let batteryInterval: Duration? = .seconds(10)
	private var lastSerial: UInt8 = 0

	mutating func start() -> [GATTOperation] {
		lastSerial = 0
		return [.subscribe(Self.reports), .write(Self.commands, [0x33])]
	}

	func operations(for command: SmartCubeCommand) -> [GATTOperation]? {
		switch command {
		case .requestBattery: [.write(Self.commands, [0x32])]
		case .requestFacelets, .requestReset: nil
		}
	}

	mutating func receive(
		_ data: [UInt8],
		from characteristic: GATTCharacteristic,
		at time: TimeInterval
	) -> SmartCubeDriverOutput {
		let length = data.count - 2
		guard
			characteristic == Self.reports, length >= 5,
			data[0] == 0x2A, Int(data[1]) == length,
			data[length] == 0x0D, data[length + 1] == 0x0A,
			data.prefix(length - 1).reduce(0, &+) == data[length - 1]
		else { return SmartCubeDriverOutput() }

		let payload = data[3..<(length - 1)]
		switch data[2] {
		case 0x01:
			return rotations(payload)
		case 0x05:
			guard payload.count == 1, let level = payload.first, level <= 100 else {
				return SmartCubeDriverOutput()
			}
			return SmartCubeDriverOutput(events: [.battery(Int(level))])
		default:
			return SmartCubeDriverOutput()
		}
	}

	private mutating func rotations(_ payload: ArraySlice<UInt8>) -> SmartCubeDriverOutput {
		guard payload.count.isMultiple(of: 2) else { return SmartCubeDriverOutput() }

		var serial = lastSerial
		var events: [SmartCubeEvent] = []
		for index in stride(from: payload.startIndex, to: payload.endIndex, by: 2) {
			let code = Int(payload[index])
			let face = code / 2
			guard face < Self.faces.count else { return SmartCubeDriverOutput() }
			serial &+= 1
			events.append(
				.quarterTurn(serial: Int(serial), face: Self.faces[face], counterclockwise: code % 2 == 1)
			)
		}
		lastSerial = serial
		return SmartCubeDriverOutput(events: events)
	}
}
