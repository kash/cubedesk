import CubeDeskPuzzles
import Foundation

struct GiikerDriver: SmartCubeDriver {
	static let service = GATTCharacteristic.fullID("aadb")
	static let systemService = GATTCharacteristic.fullID("aaaa")
	static let state = GATTCharacteristic(service: service, id: GATTCharacteristic.fullID("aadc"))
	static let systemRead = GATTCharacteristic(
		service: systemService, id: GATTCharacteristic.fullID("aaab")
	)
	static let systemWrite = GATTCharacteristic(
		service: systemService, id: GATTCharacteristic.fullID("aaac")
	)

	private static let messageLength = 20
	private static let batteryRequest: UInt8 = 0xB5
	private static let encryptionMarker: UInt8 = 0xA7
	private static let decryptionTable: [UInt8] = [
		176, 81, 104, 224, 86, 137, 237, 119, 38, 26, 193, 161, 210, 126, 150, 81, 93, 13,
		236, 249, 89, 235, 88, 24, 113, 81, 214, 131, 130, 199, 2, 169, 39, 165, 171, 41,
	]
	private static let faces: [CubeFace] = [.back, .down, .left, .up, .right, .front]

	let batteryInterval: Duration? = .seconds(10)

	private var hasInitialState = false
	private var serial = 0

	mutating func start() -> [GATTOperation] {
		[.read(Self.state), .subscribe(Self.state), .subscribe(Self.systemRead)]
	}

	mutating func operations(for command: SmartCubeCommand) -> [GATTOperation]? {
		switch command {
		case .requestBattery: [.write(Self.systemWrite, [Self.batteryRequest])]
		case .requestFacelets, .requestReset: nil
		}
	}

	mutating func receive(
		_ data: [UInt8],
		from characteristic: GATTCharacteristic,
		at time: TimeInterval
	) -> SmartCubeDriverOutput {
		switch characteristic {
		case Self.systemRead:
			guard data.count > 1 else { break }
			return SmartCubeDriverOutput(events: [.batteryLevel(Int(data[1]))])
		case Self.state:
			guard data.count >= Self.messageLength else { break }
			let message = Self.decrypt(data)
			let isInitial = !hasInitialState
			hasInitialState = true
			return SmartCubeDriverOutput(events: isInitial ? [] : readMoves(message))
		default:
			break
		}
		return SmartCubeDriverOutput()
	}

	private mutating func readMoves(_ message: [UInt8]) -> [SmartCubeEvent] {
		let faceCode = Int(message[16] >> 4)
		guard (1...Self.faces.count).contains(faceCode) else { return [] }
		let amount = message[16] & 0xF
		return (0..<(amount == 2 || amount == 9 ? 2 : 1)).map { _ in
			serial = (serial + 1) & 0xFF
			return .quarterTurn(
				serial: serial,
				face: Self.faces[faceCode - 1],
				counterclockwise: amount == 3 || amount == 9 || amount == 0
			)
		}
	}

	private static func decrypt(_ data: [UInt8]) -> [UInt8] {
		guard data[18] == encryptionMarker else { return data }
		let first = Int(data[19] >> 4)
		let second = Int(data[19] & 0xF)
		return (0..<messageLength).map {
			data[$0] &+ decryptionTable[first + $0] &+ decryptionTable[second + $0]
		}
	}
}
