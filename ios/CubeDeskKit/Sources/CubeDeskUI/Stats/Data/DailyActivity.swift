import CubeDeskCore

struct DailyActivity: Hashable, Sendable {
	let days: [DayCount]
	let solveCount: Int
	let activeDays: Int
	let busiest: Int

	init(_ days: [DayCount]) {
		self.days = days
		solveCount = days.reduce(0) { $0 + $1.count }
		activeDays = days.count { $0.count > 0 }
		busiest = days.map(\.count).max() ?? 0
	}

	var summary: String {
		if solveCount == 0 { return "No solves" }
		return "\(CountText.solves(solveCount)) on \(CountText.days(activeDays))"
	}
}
