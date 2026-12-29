import Foundation

public struct SolveStreaks: Hashable, Sendable {
	public struct Streak: Hashable, Sendable {
		public var days = 0
		public var solveCount = 0
		public var firstDay: Date?
		public var lastDay: Date?
	}

	public internal(set) var current = Streak()
	public internal(set) var longest = Streak()
	public internal(set) var averageSolvesPerStreak: Int?
	public internal(set) var activeDays = 0
}
