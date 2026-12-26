import Foundation

public struct DayCount: Identifiable, Hashable, Sendable {
	public let day: Date
	public let count: Int

	public var id: Date { day }
}
