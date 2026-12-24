import Foundation

public struct TrendPoint: Identifiable, Hashable, Sendable {
	public let solveNumber: Int
	public let time: Double
	public let date: Date?

	public var id: Int { solveNumber }
}
