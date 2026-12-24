import Foundation

struct EncryptedCubeDriver: SmartCubeDriver {
	let commandCharacteristic: GATTCharacteristic
	let stateCharacteristic: GATTCharacteristic
	let cipher: any MessageCipher
	let batteryInterval: Duration?
	private var messageProtocol: any CubeMessageProtocol

	init(
		command: GATTCharacteristic,
		state: GATTCharacteristic,
		cipher: any MessageCipher,
		messageProtocol: any CubeMessageProtocol,
		batteryInterval: Duration? = nil
	) {
		commandCharacteristic = command
		stateCharacteristic = state
		self.cipher = cipher
		self.messageProtocol = messageProtocol
		self.batteryInterval = batteryInterval
	}

	mutating func start() -> [GATTOperation] {
		[.subscribe(stateCharacteristic)] + messageProtocol.startupMessages().map(write)
	}

	mutating func operations(for command: SmartCubeCommand) -> [GATTOperation]? {
		messageProtocol.message(for: command).map { [write($0)] }
	}

	mutating func receive(
		_ data: [UInt8],
		from characteristic: GATTCharacteristic,
		at time: TimeInterval
	) -> SmartCubeDriverOutput {
		guard characteristic == stateCharacteristic, data.count >= 16 else { return SmartCubeDriverOutput() }
		let output = messageProtocol.handle(cipher.decrypt(data), at: time)
		return SmartCubeDriverOutput(
			events: output.events,
			operations: output.messages.map(write),
			disconnects: output.disconnects
		)
	}

	private func write(_ message: [UInt8]) -> GATTOperation {
		.write(commandCharacteristic, cipher.encrypt(message))
	}
}
