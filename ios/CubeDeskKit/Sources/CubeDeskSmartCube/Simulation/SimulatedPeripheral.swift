#if DEBUG
import Foundation

protocol SimulatedPeripheral: Actor {
	nonisolated var id: UUID { get }
	nonisolated var name: String { get }
	nonisolated var manufacturerData: [UInt8]? { get }
	nonisolated var table: GATTTable { get }
	var isAwake: Bool { get }
	func open(_ updates: AsyncStream<BluetoothUpdate>.Continuation)
	func perform(_ operation: GATTOperation)
	func close()
}
#endif
