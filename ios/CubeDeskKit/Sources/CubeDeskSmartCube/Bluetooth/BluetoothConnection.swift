import Foundation

struct BluetoothUpdate: Sendable {
	let characteristic: GATTCharacteristic
	let data: [UInt8]
	let receivedAt: Date
}

struct GATTTable: Sendable {
	var services: Set<String> = []
	var characteristics: Set<GATTCharacteristic> = []
	var notifyingCharacteristics: Set<GATTCharacteristic> = []
}

protocol BluetoothConnection: Sendable {
	var table: GATTTable { get }
	var updates: AsyncStream<BluetoothUpdate> { get }
	func perform(_ operation: GATTOperation) async throws
	func close() async
}
