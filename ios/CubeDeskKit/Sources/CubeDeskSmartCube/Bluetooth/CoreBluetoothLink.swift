import CoreBluetooth

final class CoreBluetoothLink {
	struct ID: Hashable, Sendable {
		let peripheral: UUID
		let attempt = UUID()
	}

	let id: ID
	let peripheral: CBPeripheral
	let updates: AsyncStream<BluetoothUpdate>
	let updateContinuation: AsyncStream<BluetoothUpdate>.Continuation
	var characteristics: [GATTCharacteristic: CBCharacteristic] = [:]
	var undiscoveredServices = 0
	var opening: CheckedContinuation<Void, any Error>?
	var operation: (request: GATTOperation, continuation: CheckedContinuation<Void, any Error>)?
	var closing: [CheckedContinuation<Void, Never>] = []

	init(peripheral: CBPeripheral) {
		id = ID(peripheral: peripheral.identifier)
		self.peripheral = peripheral
		(updates, updateContinuation) = AsyncStream.makeStream()
	}

	var table: GATTTable {
		GATTTable(
			services: Set((peripheral.services ?? []).map(\.uuid.fullID)),
			characteristics: Set(characteristics.keys),
			notifyingCharacteristics: Set(
				characteristics.filter { !$0.value.properties.isDisjoint(with: [.notify, .indicate]) }.keys
			)
		)
	}

	func finishOperation(_ request: GATTOperation, error: (any Error)?) {
		guard let operation, operation.request.matches(request) else { return }
		self.operation = nil
		operation.continuation.resume(with: error.map { .failure($0) } ?? .success(()))
	}

	func finish() {
		opening?.resume(throwing: BluetoothError.disconnected)
		opening = nil
		operation?.continuation.resume(throwing: BluetoothError.disconnected)
		operation = nil
		updateContinuation.finish()
		closing.forEach { $0.resume() }
		closing = []
	}
}

extension GATTOperation {
	fileprivate func matches(_ other: GATTOperation) -> Bool {
		switch (self, other) {
		case (.subscribe(let first), .subscribe(let second)),
			(.read(let first), .read(let second)),
			(.write(let first, _), .write(let second, _)):
			first == second
		default:
			false
		}
	}
}

extension CBUUID {
	var fullID: String {
		let id = uuidString.lowercased()
		switch id.count {
		case 4: return GATTCharacteristic.fullID(id)
		case 8: return "\(id)-0000-1000-8000-00805f9b34fb"
		default: return id
		}
	}
}

extension GATTCharacteristic {
	init?(_ characteristic: CBCharacteristic) {
		guard let service = characteristic.service else { return nil }
		self.init(service: service.uuid.fullID, id: characteristic.uuid.fullID)
	}
}
