import Foundation

struct CubeMessageOutput: Sendable {
	var events: [SmartCubeEvent] = []
	var messages: [[UInt8]] = []
	var disconnects = false
}

protocol CubeMessageProtocol: Sendable {
	func message(for command: SmartCubeCommand) -> [UInt8]?
	func startupMessages() -> [[UInt8]]
	mutating func handle(_ message: [UInt8], at time: TimeInterval) -> CubeMessageOutput
}

extension CubeMessageProtocol {
	func startupMessages() -> [[UInt8]] { [] }
}
