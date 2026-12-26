import Foundation

protocol BluetoothCentral: Sendable {
	var isAuthorized: Bool { get }
	var isDenied: Bool { get }
	func availabilityUpdates() async -> AsyncStream<BluetoothAvailability>
	func advertisements() async -> AsyncStream<BluetoothAdvertisement>
	func connect(to id: UUID) async throws -> any BluetoothConnection
}

extension BluetoothCentral {
	func connect(to id: UUID, timeout: Duration) async throws -> any BluetoothConnection {
		try await withThrowingTaskGroup(of: (any BluetoothConnection).self) { group in
			group.addTask { try await connect(to: id) }
			group.addTask {
				try await Task.sleep(for: timeout)
				throw BluetoothError.timedOut
			}
			defer { group.cancelAll() }
			guard let connection = try await group.next() else { throw BluetoothError.timedOut }
			return connection
		}
	}
}
