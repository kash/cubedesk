import CubeDeskPuzzles
import Foundation

// Protocol details from smartcube-web-bluetooth (MIT) by Pau Oliva and csTimer (GPL-3.0) by cs0x7f
struct MoYuMHCDriver: SmartCubeDriver {
	static let service = GATTCharacteristic.fullID("1000")
	static let command = characteristic("1001")
	static let response = characteristic("1002")
	static let turn = characteristic("1003")

	private static let batteryCode = 3
	private static let stateCode = 10
	private static let frameLength = 20
	private static let framePayloadLength = 18
	private static let faces: [CubeFace] = [.down, .left, .back, .right, .front, .up]
	private static let stickerFacelets = [
		Array(27...35), (36...44).reversed(), (45...53).reversed(),
		(9...17).reversed(), (18...26).reversed(), Array(0...8),
	]
	private static let rotationSteps = 9
	private static let halfTurn = 4

	let batteryInterval: Duration? = .seconds(60)

	private var sendCount: UInt8 = 0
	private var requestID = 0
	private var pending: [Int: SmartCubeCommand] = [:]
	private var responseParts: [(index: UInt8, payload: ArraySlice<UInt8>)] = []
	private var rotations = [Int](repeating: 0, count: 6)
	private var serial = 0

	mutating func start() -> [GATTOperation] {
		[.subscribe(Self.response), .subscribe(Self.turn)]
	}

	mutating func operations(for command: SmartCubeCommand) -> [GATTOperation]? {
		switch command {
		case .requestFacelets: request(Self.stateCode, for: command)
		case .requestBattery: request(Self.batteryCode, for: command)
		case .requestReset: request(Self.stateCode, for: command, payload: Self.solvedPayload)
		}
	}

	mutating func receive(
		_ data: [UInt8],
		from characteristic: GATTCharacteristic,
		at time: TimeInterval
	) -> SmartCubeDriverOutput {
		switch characteristic {
		case Self.response: SmartCubeDriverOutput(events: readResponse(data))
		case Self.turn: SmartCubeDriverOutput(events: readTurns(data))
		default: SmartCubeDriverOutput()
		}
	}

	private mutating func request(
		_ code: Int,
		for command: SmartCubeCommand,
		payload: [UInt8] = []
	) -> [GATTOperation] {
		requestID = (requestID + 1) % 8
		pending[requestID << 5 | code] = command
		let body = [UInt8(code | (payload.isEmpty ? 0 : 0x10) | requestID << 5)] + payload

		let frameCount = (body.count + Self.framePayloadLength - 1) / Self.framePayloadLength
		return (0..<frameCount).map { index in
			let part = body.dropFirst(index * Self.framePayloadLength).prefix(Self.framePayloadLength)
			let frame = [UInt8](
				padding: [sendCount, UInt8(index | frameCount << 4)] + part,
				to: Self.frameLength
			)
			sendCount &+= 1
			return .write(Self.command, frame)
		}
	}

	private mutating func readResponse(_ data: [UInt8]) -> [SmartCubeEvent] {
		guard data.count >= 2 else { return [] }
		let index = data[1] & 0xF
		responseParts.append((index, data.dropFirst(2)))
		guard Int(index) == Int(data[1] >> 4) - 1 else { return [] }

		let response = responseParts.sorted { $0.index < $1.index }.flatMap(\.payload)
		responseParts = []
		guard
			let header = response.first,
			let command = pending.removeValue(forKey: Int(header & 0xEF)),
			header & 0x10 != 0
		else { return [] }

		let payload = Array(response.dropFirst())
		switch command {
		case .requestFacelets:
			guard let reported = Self.readState(payload) else { return [] }
			rotations = reported.rotations
			return [.facelets(serial: serial, state: reported.state)]
		case .requestBattery:
			guard payload.count >= 4 else { return [] }
			return [.batteryLevel(Int(payload[2]) | Int(payload[3]) << 8)]
		case .requestReset:
			rotations = [Int](repeating: 0, count: 6)
			return []
		}
	}

	private mutating func readTurns(_ data: [UInt8]) -> [SmartCubeEvent] {
		guard let count = data.first, data.count >= 1 + Int(count) * 6 else { return [] }
		return (0..<Int(count)).compactMap { index in
			let face = Int(data[1 + index * 6 + 4])
			guard face < Self.faces.count else { return nil }
			let angle = Double(Int8(bitPattern: data[1 + index * 6 + 5]))
			let before = rotations[face]
			let after = before + Int((angle / 36 + 0.5).rounded(.down))
			rotations[face] = (after + Self.rotationSteps) % Self.rotationSteps

			let wasPastHalf = before > Self.halfTurn
			let isPastHalf = after > Self.halfTurn
			guard wasPastHalf != isPastHalf else { return nil }
			serial = (serial + 1) & 0xFF
			return .quarterTurn(serial: serial, face: Self.faces[face], counterclockwise: wasPastHalf)
		}
	}

	private static func readState(_ payload: [UInt8]) -> (state: CubeState, rotations: [Int])? {
		guard payload.count >= 30 else { return nil }
		var stickers = [CubeFace](repeating: .up, count: 54)
		for (face, facelets) in stickerFacelets.enumerated() {
			for (index, facelet) in facelets.enumerated() {
				let color = payload.nibble(face * 9 + index)
				guard color < faces.count else { return nil }
				stickers[facelet] = faces[color]
			}
		}
		guard let state = CubeState(faces: stickers) else { return nil }
		return (state, (0..<6).map { payload.nibble(54 + $0) % rotationSteps })
	}

	private static let solvedPayload: [UInt8] = {
		let stickers = (0..<54).map { UInt8($0 / 9) } + [UInt8](repeating: 0, count: 6)
		return stride(from: 0, to: stickers.count, by: 2).map { stickers[$0] | stickers[$0 + 1] << 4 }
	}()

	private static func characteristic(_ id: String) -> GATTCharacteristic {
		GATTCharacteristic(service: service, id: GATTCharacteristic.fullID(id))
	}
}
