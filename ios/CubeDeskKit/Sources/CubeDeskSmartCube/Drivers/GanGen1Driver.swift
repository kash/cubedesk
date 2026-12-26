import CubeDeskPuzzles
import Foundation

// Protocol details from csTimer (GPL-3.0) by cs0x7f
struct GanGen1Driver: SmartCubeDriver {
	static let service = GATTCharacteristic.fullID("fff0")
	static let deviceInfoService = GATTCharacteristic.fullID("180a")

	static let firmware = characteristic(deviceInfoService, "2a28")
	static let hardware = characteristic(deviceInfoService, "2a23")
	static let facelets = characteristic(service, "fff2")
	static let state = characteristic(service, "fff5")
	static let battery = characteristic(service, "fff7")

	private static let keys: [[UInt8]] = [
		[
			0xC6, 0xCA, 0x15, 0xDF, 0x4F, 0x6E, 0x13, 0xB6,
			0x77, 0x0D, 0xE6, 0x59, 0x3A, 0xAF, 0xBA, 0xA2,
		],
		[
			0x43, 0xE2, 0x5B, 0xD6, 0x7D, 0xDC, 0x78, 0xD8,
			0x07, 0x60, 0xA3, 0xDA, 0x82, 0x3C, 0x01, 0xF1,
		],
	]
	private static let moveHistoryLength = 6
	private static let batteryPollInterval: TimeInterval = 60

	let batteryInterval: Duration? = nil

	private var baseKey: [UInt8]?
	private var cipher: AES128?
	private var moveCount: Int?
	private var serial = 0
	private var lastBatteryRead: TimeInterval?

	mutating func start() -> [GATTOperation] {
		[.read(Self.firmware), .read(Self.hardware), .read(Self.state)]
	}

	mutating func operations(for command: SmartCubeCommand) -> [GATTOperation]? {
		switch command {
		case .requestFacelets: [.read(Self.facelets)]
		case .requestBattery: [.read(Self.battery)]
		case .requestReset: nil
		}
	}

	mutating func receive(
		_ data: [UInt8],
		from characteristic: GATTCharacteristic,
		at time: TimeInterval
	) -> SmartCubeDriverOutput {
		var output = SmartCubeDriverOutput()
		switch characteristic {
		case Self.firmware:
			baseKey = Self.baseKey(firmware: data)
		case Self.hardware:
			guard var key = baseKey, data.count >= 6 else { break }
			for index in 0..<6 { key[index] &+= data[5 - index] }
			cipher = AES128(key: key)
		case Self.state:
			output.events = readMoves(decrypt(data))
			output.operations = [.read(Self.state)]
			let lastRead = lastBatteryRead ?? time
			lastBatteryRead = lastRead
			if time - lastRead > Self.batteryPollInterval {
				lastBatteryRead = time
				output.operations.append(.read(Self.battery))
			}
		case Self.facelets:
			if let state = Self.readState(decrypt(data)) {
				output.events = [.facelets(serial: serial, state: state)]
			}
		case Self.battery:
			let level = decrypt(data)
			guard level.count > 7 else { break }
			lastBatteryRead = time
			output.events = [.batteryLevel(Int(level[7]))]
		default:
			break
		}
		return output
	}

	private func decrypt(_ data: [UInt8]) -> [UInt8] {
		guard let cipher, data.count >= 16 else { return data }
		var result = data
		if result.count > 16 {
			let tail = (result.count - 16)..<result.count
			result.replaceSubrange(tail, with: cipher.decryptBlock(Array(result[tail])))
		}
		result.replaceSubrange(0..<16, with: cipher.decryptBlock(Array(result[0..<16])))
		return result
	}

	private mutating func readMoves(_ state: [UInt8]) -> [SmartCubeEvent] {
		guard state.count >= 13 + Self.moveHistoryLength else { return [] }
		let count = Int(state[12])
		defer { moveCount = count }
		guard let moveCount else { return [] }

		let newMoves = min((count - moveCount) & 0xFF, Self.moveHistoryLength)
		return state[13..<(13 + Self.moveHistoryLength)].suffix(newMoves).flatMap { code -> [SmartCubeEvent] in
			guard let face = CubeFace(rawValue: Int(code) / 3) else { return [] }
			let power = code % 3
			return (0..<(power == 1 ? 2 : 1)).map { _ in
				serial = (serial + 1) & 0xFF
				return .quarterTurn(serial: serial, face: face, counterclockwise: power == 2)
			}
		}
	}

	private static func baseKey(firmware: [UInt8]) -> [UInt8]? {
		guard firmware.count >= 3 else { return nil }
		let version = Int(firmware[0]) << 16 | Int(firmware[1]) << 8 | Int(firmware[2])
		guard version > 0x010007, version & 0xFFFE00 == 0x010000 else { return nil }
		return keys[version >> 8 & 0xFF]
	}

	private static func readState(_ data: [UInt8]) -> CubeState? {
		guard data.count >= 18 else { return nil }
		var stickers: [CubeFace] = []
		for face in CubeFace.allCases {
			let start = face.rawValue * 3
			let bits = (0..<3).reduce(0) { $0 << 8 | Int(data[(start + $1) ^ 1]) }
			for index in 0..<8 {
				if index == 4 { stickers.append(face) }
				guard let color = CubeFace(rawValue: bits >> (21 - index * 3) & 7) else { return nil }
				stickers.append(color)
			}
		}
		return CubeState(faces: stickers)
	}

	private static func characteristic(_ service: String, _ id: String) -> GATTCharacteristic {
		GATTCharacteristic(service: service, id: GATTCharacteristic.fullID(id))
	}
}
