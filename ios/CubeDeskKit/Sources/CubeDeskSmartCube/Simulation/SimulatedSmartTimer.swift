#if DEBUG
import Foundation

public actor SimulatedSmartTimer: SimulatedPeripheral {
	public nonisolated let id = UUID()
	public nonisolated let name = "GAN-Timer-SIM"
	nonisolated let manufacturerData: [UInt8]? = nil
	nonisolated let table = GATTTable(
		services: [GanTimerProtocol.service],
		characteristics: [GanTimerProtocol.state],
		notifyingCharacteristics: [GanTimerProtocol.state]
	)

	var isAwake = true
	private var updates: AsyncStream<BluetoothUpdate>.Continuation?

	public init() {}

	public func placeHands() { send(6) }
	public func liftHands() { send(2) }
	public func getReady() { send(1) }
	public func start() { send(3) }
	public func reset() { send(5) }

	public func stop(milliseconds: Int) {
		let fraction = milliseconds % 1000
		send(4, [
			UInt8(milliseconds / 60000), UInt8(milliseconds / 1000 % 60),
			UInt8(fraction & 0xFF), UInt8(fraction >> 8),
		])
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

	func perform(_ operation: GATTOperation) {}

	func close() {
		updates?.finish()
		updates = nil
	}

	private func send(_ state: UInt8, _ time: [UInt8] = []) {
		let content = [0x01, state] + time + [0x00, 0x00]
		updates?.yield(
			BluetoothUpdate(
				characteristic: GanTimerProtocol.state,
				data: [0xFE, UInt8(content.count)] + content,
				receivedAt: .now
			)
		)
	}
}
#endif
