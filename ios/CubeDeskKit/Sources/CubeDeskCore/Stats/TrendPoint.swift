import Foundation

public struct TrendPoint: Identifiable, Hashable, Sendable {
	public let solveNumber: Int
	public let time: Double
	public let date: Date?

	public var id: Int { solveNumber }

	public init(solveNumber: Int, time: Double, date: Date?) {
		self.solveNumber = solveNumber
		self.time = time
		self.date = date
	}
}
