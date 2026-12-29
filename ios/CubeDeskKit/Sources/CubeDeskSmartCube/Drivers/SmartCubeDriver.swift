import Foundation

struct SmartCubeDriverOutput: Sendable {
	var events: [SmartCubeEvent] = []
	var operations: [GATTOperation] = []
	var disconnects = false
}

protocol SmartCubeDriver: Sendable {
	var batteryInterval: Duration? { get }
	mutating func start() -> [GATTOperation]
	mutating func operations(for command: SmartCubeCommand) -> [GATTOperation]?
	mutating func receive(
		_ data: [UInt8],
		from characteristic: GATTCharacteristic,
		at time: TimeInterval
	) -> SmartCubeDriverOutput
}
