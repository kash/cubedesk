#if DEBUG
import Foundation

final class SimulatedBluetoothCentral: BluetoothCentral {
	private struct Connection: BluetoothConnection {
		let peripheral: any SimulatedPeripheral
		let updates: AsyncStream<BluetoothUpdate>

		var table: GATTTable { peripheral.table }

		func perform(_ operation: GATTOperation) async throws {
			guard table.characteristics.contains(operation.characteristic) else {
				throw BluetoothError.missingCharacteristic
			}
			await peripheral.perform(operation)
		}

		func close() async {
			await peripheral.close()
		}
	}

	private static let advertisingInterval: Duration = .milliseconds(100)

	let isAuthorized = true
	let isDenied = false
	private let peripherals: [any SimulatedPeripheral]

	init(_ peripherals: [any SimulatedPeripheral]) {
		self.peripherals = peripherals
	}

	func availabilityUpdates() async -> AsyncStream<BluetoothAvailability> {
		AsyncStream { $0.yield(.ready) }
	}

	func advertisements() async -> AsyncStream<BluetoothAdvertisement> {
		let (stream, continuation) = AsyncStream<BluetoothAdvertisement>.makeStream()
		let task = Task { [peripherals] in
			while !Task.isCancelled {
				for peripheral in peripherals where await peripheral.isAwake {
					continuation.yield(
						BluetoothAdvertisement(
							id: peripheral.id,
							name: peripheral.name,
							signalStrength: -50,
							manufacturerData: peripheral.manufacturerData
						)
					)
				}
				try? await Task.sleep(for: Self.advertisingInterval)
			}
		}
		continuation.onTermination = { _ in task.cancel() }
		return stream
	}

	func connect(to id: UUID) async throws -> any BluetoothConnection {
		guard let peripheral = peripherals.first(where: { $0.id == id }) else {
			throw BluetoothError.deviceNotFound
		}
		while await !peripheral.isAwake {
			try await Task.sleep(for: Self.advertisingInterval)
		}
		let (stream, continuation) = AsyncStream<BluetoothUpdate>.makeStream()
		await peripheral.open(continuation)
		return Connection(peripheral: peripheral, updates: stream)
	}
}
#endif
