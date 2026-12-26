import Foundation

final class CoreBluetoothConnection: BluetoothConnection {
	let table: GATTTable
	let updates: AsyncStream<BluetoothUpdate>
	private let link: CoreBluetoothLink.ID
	private let central: CoreBluetoothCentral

	init(
		link: CoreBluetoothLink.ID,
		table: GATTTable,
		updates: AsyncStream<BluetoothUpdate>,
		central: CoreBluetoothCentral
	) {
		self.link = link
		self.table = table
		self.updates = updates
		self.central = central
	}

	deinit {
		Task { [central, link] in await central.close(link) }
	}

	func perform(_ operation: GATTOperation) async throws {
		try await central.perform(operation, on: link)
	}

	func close() async {
		await central.close(link)
	}
}
