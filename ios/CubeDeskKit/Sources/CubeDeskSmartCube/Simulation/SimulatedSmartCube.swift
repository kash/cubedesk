#if DEBUG
import CubeDeskPuzzles
import Foundation

public actor SimulatedSmartCube: SimulatedPeripheral {
	private static let service = "00000010-0000-fff7-fff6-fff5fff4fff0"
	private static let command = GATTCharacteristic(
		service: service, id: GATTCharacteristic.fullID("fff5")
	)
	private static let notifications = GATTCharacteristic(
		service: service, id: GATTCharacteristic.fullID("fff6")
	)
	private static let faceMasks = [2, 32, 8, 1, 16, 4]
	private static let historyFaceCodes = [1, 5, 3, 0, 4, 2]

	public nonisolated let id = UUID()
	public nonisolated let name: String
	public nonisolated let puzzle: SmartPuzzle
	public nonisolated let macAddress: MACAddress
	nonisolated let manufacturerData: [UInt8]?
	nonisolated let table = GATTTable(
		services: [service], characteristics: [command, notifications], notifyingCharacteristics: [notifications]
	)

	public private(set) var state: CubeState
	var isAwake = true

	private let cipher: SaltedCipher
	private let batteryLevel: UInt8
	private var updates: AsyncStream<BluetoothUpdate>.Continuation?
	private var serial = 0
	private var history: [CubeTurn] = []

	public init(
		puzzle: SmartPuzzle = .cube3x3,
		state: CubeState = .solved,
		batteryLevel: Int = 85,
		advertisesMACAddress: Bool = true
	) {
		self.puzzle = puzzle
		self.state = state
		self.batteryLevel = UInt8(clamping: batteryLevel)
		name = puzzle == .cube2x2 ? "gan251ui_SIM" : "GAN12uiM_SIM"
		let bytes = (0..<6).map { _ in UInt8.random(in: .min ... .max) }
		macAddress = MACAddress(bytes: bytes)
		manufacturerData = advertisesMACAddress ? [0x01, 0x00, 0x00, 0x00, 0x00] + bytes.reversed() : nil
		cipher = SaltedCipher(puzzle == .cube2x2 ? .gan2x2 : .gan, address: macAddress)
	}

	public func turn(_ turn: CubeTurn) {
		for quarterTurn in reportedQuarterTurns(turn) {
			record(quarterTurn)
			send(moveMessage(quarterTurn))
		}
	}

	public func turnWithoutSending(_ turn: CubeTurn) {
		reportedQuarterTurns(turn).forEach(record)
	}

	public func perform(_ turns: [CubeTurn], interval: Duration = .milliseconds(150)) async {
		for turn in turns {
			self.turn(turn)
			try? await Task.sleep(for: interval)
		}
	}

	public func rotate(x: Double, y: Double, z: Double, w: Double) {
		var message = MessageBits(length: 20, head: [0xEC])
		for (index, value) in [w, x, -z, y].enumerated() {
			let magnitude = Int((abs(value) * 0x7FFF).rounded())
			message.set(16 + index * 16, 16, magnitude | (value < 0 ? 0x8000 : 0))
		}
		send(message.bytes)
	}

	public func sleep() {
		isAwake = false
		close()
	}

	public func wake() {
		isAwake = true
	}

	func open(_ updates: AsyncStream<BluetoothUpdate>.Continuation) {
		self.updates = updates
	}

	func close() {
		updates?.finish()
		updates = nil
	}

	func perform(_ operation: GATTOperation) {
		guard case .write(Self.command, let data) = operation else { return }
		let request = cipher.decrypt(data)
		switch (request[0], request[3]) {
		case (0xDD, 0xED):
			send(stateMessage())
		case (0xDD, 0xEF):
			send(MessageBits(length: 20, head: [0xEF, 0x03, 0x00, 0x00, batteryLevel]).bytes)
		case (0xD1, _):
			send(historyMessage(from: Int(request[2]), count: Int(request[4])))
		case (0xD2, _):
			state = .solved
		default:
			break
		}
	}

	private func reportedQuarterTurns(_ turn: CubeTurn) -> [CubeTurn] {
		let face = reportedFace(for: turn.face)
		return turn.amount == .half
			? [CubeTurn(face), CubeTurn(face)]
			: [CubeTurn(face, turn.amount)]
	}

	private func record(_ quarterTurn: CubeTurn) {
		state.apply(quarterTurn)
		serial = (serial + 1) & 0xFF
		history.insert(quarterTurn, at: 0)
	}

	private func reportedFace(for face: CubeFace) -> CubeFace {
		guard puzzle == .cube2x2 else { return face }
		return switch face {
		case .up, .down: .up
		case .right, .left: .right
		case .front, .back: .front
		}
	}

	private func moveMessage(_ turn: CubeTurn) -> [UInt8] {
		var message = MessageBits(length: 20, head: [0x01, 0x09])
		message.set(48, 8, serial)
		message.set(64, 2, turn.amount == .counterclockwise ? 1 : 0)
		message.set(66, 6, Self.faceMasks[turn.face.rawValue])
		return message.bytes
	}

	private func historyMessage(from start: Int, count: Int) -> [UInt8] {
		var message = MessageBits(length: 20, head: [0xD1, UInt8(count / 2 + 1), UInt8(start)])
		for index in 0..<min(count, 34) {
			let age = (serial - start + index) & 0xFF
			guard age < history.count else { break }
			message.set(24 + index * 4, 3, Self.historyFaceCodes[history[age].face.rawValue])
			message.set(27 + index * 4, 1, history[age].amount == .counterclockwise ? 1 : 0)
		}
		return message.bytes
	}

	private func stateMessage() -> [UInt8] {
		var message = MessageBits(length: 20, head: [0xED, 0x0E])
		message.set(16, 8, serial)
		for index in 0..<7 {
			message.set(32 + index * 3, 3, Int(state.cornerPermutation[index]))
			message.set(53 + index * 2, 2, Int(state.cornerOrientation[index]))
		}
		for index in 0..<11 {
			message.set(69 + index * 4, 4, Int(state.edgePermutation[index]))
			message.set(113 + index, 1, Int(state.edgeOrientation[index]))
		}
		return message.bytes
	}

	private func send(_ message: [UInt8]) {
		updates?.yield(
			BluetoothUpdate(
				characteristic: Self.notifications, data: cipher.encrypt(message), receivedAt: .now
			)
		)
	}
}
#endif
