import CubeDeskPuzzles
import Foundation

struct GiikerDriver: SmartCubeDriver {
	static let service = GATTCharacteristic.fullID("aadb")
	private static let report = GATTCharacteristic(service: service, id: GATTCharacteristic.fullID("aadc"))
	private static let system = GATTCharacteristic.fullID("aaaa")
	private static let battery = GATTCharacteristic(service: system, id: GATTCharacteristic.fullID("aaab"))
	private static let command = GATTCharacteristic(service: system, id: GATTCharacteristic.fullID("aaac"))

	private static let faces: [CubeFace] = [.back, .down, .left, .up, .right, .front]
	private static let moveKey: [UInt8] = [
		93, 13, 236, 249, 89, 235, 88, 24, 113, 81, 214, 131, 130, 199, 2, 169,
	]

	let batteryInterval: Duration? = .seconds(10)
	private var previousReport: [UInt8]?
	private var serial: UInt8 = 0

	mutating func start() -> [GATTOperation] {
		self = Self()
		return [.read(Self.report), .subscribe(Self.report), .subscribe(Self.battery)]
	}

	func operations(for command: SmartCubeCommand) -> [GATTOperation]? {
		guard command == .requestBattery else { return nil }
		return [.write(Self.command, [0xB5])]
	}

	mutating func receive(
		_ data: [UInt8],
		from characteristic: GATTCharacteristic,
		at time: TimeInterval
	) -> SmartCubeDriverOutput {
		if characteristic == Self.battery, data.count >= 2 {
			return SmartCubeDriverOutput(events: [.batteryLevel(Int(data[1]))])
		}
		guard characteristic == Self.report, data.count >= 20 else { return SmartCubeDriverOutput() }
		defer { previousReport = data }
		guard let previousReport, previousReport != data else { return SmartCubeDriverOutput() }

		let code = Self.moveCode(in: data)
		let index = Int(code >> 4) - 1
		guard Self.faces.indices.contains(index) else { return SmartCubeDriverOutput() }
		let turns: Int
		switch code & 0x0F {
		case 1: turns = 1
		case 2: turns = 2
		case 0, 3: turns = -1
		case 9: turns = -2
		default: return SmartCubeDriverOutput()
		}

		var output = SmartCubeDriverOutput()
		for _ in 0..<abs(turns) {
			serial &+= 1
			output.events.append(
				.quarterTurn(serial: Int(serial), face: Self.faces[index], counterclockwise: turns < 0)
			)
		}
		return output
	}

	private static func moveCode(in report: [UInt8]) -> UInt8 {
		guard report[18] == 0xA7 else { return report[16] }
		let selector = Int(report[19])
		return report[16] &+ moveKey[selector >> 4] &+ moveKey[selector & 0x0F]
	}
}
