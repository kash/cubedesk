import Foundation

public struct SmartSolve: Equatable, Sendable {
	public let scramble: String
	public let startedAt: Date
	public let endedAt: Date
	public let inspectionTime: Double
	public let turnCount: Int?
	public let encodedTurns: String?

	public var rawTime: Double {
		Double(endedAt.milliseconds - startedAt.milliseconds) / 1000
	}
}
