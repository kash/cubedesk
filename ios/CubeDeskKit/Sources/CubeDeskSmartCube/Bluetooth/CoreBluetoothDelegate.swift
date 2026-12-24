import CoreBluetooth

final class CoreBluetoothDelegate: NSObject, CBCentralManagerDelegate, CBPeripheralDelegate, Sendable {
	private unowned let owner: CoreBluetoothCentral

	init(owner: CoreBluetoothCentral) {
		self.owner = owner
	}

	func centralManagerDidUpdateState(_ central: CBCentralManager) {
		owner.assumeIsolated { $0.stateChanged() }
	}

	func centralManager(
		_ central: CBCentralManager,
		didDiscover peripheral: CBPeripheral,
		advertisementData: [String: Any],
		rssi: NSNumber
	) {
		let advertisement = BluetoothAdvertisement(
			id: peripheral.identifier,
			name: advertisementData[CBAdvertisementDataLocalNameKey] as? String ?? peripheral.name,
			signalStrength: rssi.intValue,
			manufacturerData: (advertisementData[CBAdvertisementDataManufacturerDataKey] as? Data).map(Array.init)
		)
		nonisolated(unsafe) let peripheral = peripheral
		owner.assumeIsolated { $0.discovered(peripheral, advertisement: advertisement) }
	}

	func centralManager(_ central: CBCentralManager, didConnect peripheral: CBPeripheral) {
		peripheral.discoverServices(nil)
	}

	func centralManager(
		_ central: CBCentralManager,
		didFailToConnect peripheral: CBPeripheral,
		error: (any Error)?
	) {
		let id = peripheral.identifier
		owner.assumeIsolated { $0.disconnected(id) }
	}

	func centralManager(
		_ central: CBCentralManager,
		didDisconnectPeripheral peripheral: CBPeripheral,
		error: (any Error)?
	) {
		let id = peripheral.identifier
		owner.assumeIsolated { $0.disconnected(id) }
	}

	func peripheral(_ peripheral: CBPeripheral, didDiscoverServices error: (any Error)?) {
		let id = peripheral.identifier
		owner.assumeIsolated { $0.discoveredServices(id) }
	}

	func peripheral(
		_ peripheral: CBPeripheral,
		didDiscoverCharacteristicsFor service: CBService,
		error: (any Error)?
	) {
		let id = peripheral.identifier
		nonisolated(unsafe) let service = service
		owner.assumeIsolated { $0.discoveredCharacteristics(of: service, on: id) }
	}

	func peripheral(
		_ peripheral: CBPeripheral,
		didUpdateValueFor characteristic: CBCharacteristic,
		error: (any Error)?
	) {
		let receivedAt = Date()
		guard let source = GATTCharacteristic(characteristic) else { return }
		let id = peripheral.identifier
		let update = characteristic.value.map {
			BluetoothUpdate(characteristic: source, data: Array($0), receivedAt: receivedAt)
		}
		owner.assumeIsolated { $0.received(error == nil ? update : nil, on: id) }
		finish(.read(source), on: id, error: error)
	}

	func peripheral(
		_ peripheral: CBPeripheral,
		didWriteValueFor characteristic: CBCharacteristic,
		error: (any Error)?
	) {
		guard let target = GATTCharacteristic(characteristic) else { return }
		finish(.write(target, []), on: peripheral.identifier, error: error)
	}

	func peripheral(
		_ peripheral: CBPeripheral,
		didUpdateNotificationStateFor characteristic: CBCharacteristic,
		error: (any Error)?
	) {
		guard let target = GATTCharacteristic(characteristic) else { return }
		finish(.subscribe(target), on: peripheral.identifier, error: error)
	}

	private func finish(_ operation: GATTOperation, on id: UUID, error: (any Error)?) {
		owner.assumeIsolated { $0.finished(operation, on: id, error: error) }
	}
}
