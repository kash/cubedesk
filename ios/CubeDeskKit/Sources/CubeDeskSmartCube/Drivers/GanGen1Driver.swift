import CubeDeskPuzzles
import Foundation

struct GanGen1Driver: SmartCubeDriver {
	static let service = GATTCharacteristic.fullID("fff0")
	static let deviceInfoService = GATTCharacteristic.fullID("180a")

	private static let firmware = characteristic("2a28", on: deviceInfoService)
	private static let systemID = characteristic("2a23", on: deviceInfoService)
	private static let moves = characteristic("fff5", on: service)
	private static let facelets = characteristic("fff2", on: service)
	private static let battery = characteristic("fff7", on: service)

	private static func characteristic(_ id: String, on service: String) -> GATTCharacteristic {
		GATTCharacteristic(service: service, id: GATTCharacteristic.fullID(id))
	}

	private enum Phase {
		case firmware
		case systemID(key: [UInt8])
		case polling(SaltedCipher?)
	}

	let batteryInterval: Duration? = .seconds(60)
	private var phase = Phase.firmware
	private var deferredReads: [GATTOperation] = []
	private var counter: UInt8?
	private var serial: UInt8 = 0

	mutating func start() -> [GATTOperation] {
		self = Self()
		return [.read(Self.firmware)]
	}

	mutating func operations(for command: SmartCubeCommand) -> [GATTOperation]? {
		let read: GATTOperation
		switch command {
		case .requestFacelets: read = .read(Self.facelets)
		case .requestBattery: read = .read(Self.battery)
		case .requestReset: return nil
		}
		if counter != nil { return [read] }
		if !deferredReads.contains(read) { deferredReads.append(read) }
		return []
	}

	mutating func receive(
		_ data: [UInt8],
		from characteristic: GATTCharacteristic,
		at time: TimeInterval
	) -> SmartCubeDriverOutput {
		switch phase {
		case .firmware:
			guard characteristic == Self.firmware else { break }
			guard data.count >= 3 else { return SmartCubeDriverOutput(disconnects: true) }
			if let key = Self.firmwareKey(major: data[0], minor: data[1], patch: data[2]) {
				phase = .systemID(key: key)
				return SmartCubeDriverOutput(operations: [.read(Self.systemID)])
			}
			phase = .polling(nil)
			return SmartCubeDriverOutput(operations: [.read(Self.moves)])
		case .systemID(let key):
			guard characteristic == Self.systemID else { break }
			guard let cipher = SaltedCipher(ganGen1Key: key, systemID: data) else {
				return SmartCubeDriverOutput(disconnects: true)
			}
			phase = .polling(cipher)
			return SmartCubeDriverOutput(operations: [.read(Self.moves)])
		case .polling(let cipher):
			return report(cipher?.decrypt(data) ?? data, from: characteristic)
		}
		return SmartCubeDriverOutput()
	}

	private static func firmwareKey(major: UInt8, minor: UInt8, patch: UInt8) -> [UInt8]? {
		switch (major, minor, patch) {
		case (1, 0, 8...):
			[
				0xC6, 0xCA, 0x15, 0xDF, 0x4F, 0x6E, 0x13, 0xB6,
				0x77, 0x0D, 0xE6, 0x59, 0x3A, 0xAF, 0xBA, 0xA2,
			]
		case (1, 1, _):
			[
				0x43, 0xE2, 0x5B, 0xD6, 0x7D, 0xDC, 0x78, 0xD8,
				0x07, 0x60, 0xA3, 0xDA, 0x82, 0x3C, 0x01, 0xF1,
			]
		default:
			nil
		}
	}

	private mutating func report(_ bytes: [UInt8], from source: GATTCharacteristic) -> SmartCubeDriverOutput {
		switch source {
		case Self.moves:
			guard bytes.count >= 19 else { return SmartCubeDriverOutput(operations: [.read(Self.moves)]) }
			let events = turns(counter: bytes[12], history: bytes[13..<19])
			let reads = deferredReads + [.read(Self.moves)]
			deferredReads = []
			return SmartCubeDriverOutput(events: events, operations: reads)
		case Self.facelets:
			guard let state = Self.state(bytes) else { break }
			return SmartCubeDriverOutput(events: [.facelets(serial: Int(serial), state: state)])
		case Self.battery where bytes.count >= 8:
			return SmartCubeDriverOutput(events: [.batteryLevel(Int(bytes[7]))])
		default:
			break
		}
		return SmartCubeDriverOutput()
	}

	private mutating func turns(counter next: UInt8, history: ArraySlice<UInt8>) -> [SmartCubeEvent] {
		defer { counter = next }
		guard let counter else { return [] }
		var events: [SmartCubeEvent] = []
		for code in history.suffix(Int(next &- counter)) {
			guard
				let face = CubeFace(rawValue: Int(code / 3)),
				let amount = CubeTurn.Amount(rawValue: Int(code % 3) + 1)
			else { continue }
			let quarters = amount == .half ? 2 : 1
			for _ in 0..<quarters {
				serial &+= 1
				events.append(
					.quarterTurn(serial: Int(serial), face: face, counterclockwise: amount == .counterclockwise)
				)
			}
		}
		return events
	}

	private static func state(_ bytes: [UInt8]) -> CubeState? {
		guard bytes.count >= 18 else { return nil }
		var packed = Array(bytes.prefix(18))
		for pair in stride(from: 0, to: packed.count, by: 2) {
			packed.swapAt(pair, pair + 1)
		}
		let reader = BitReader(bytes: packed)
		var faces: [CubeFace] = []
		for center in CubeFace.allCases {
			for sticker in 0..<8 {
				if sticker == 4 { faces.append(center) }
				let offset = (center.rawValue * 8 + sticker) * 3
				guard let color = CubeFace(rawValue: reader.bits(offset, 3)) else { return nil }
				faces.append(color)
			}
		}
		return CubeState(faces: faces)
	}
}
