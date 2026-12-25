import CubeDeskCore
import Foundation

struct EventReport: Sendable {
	struct Average: Identifiable, Hashable, Sendable {
		let count: Int
		let current: Double?
		let best: Double?
		let worst: Double?

		var id: Int { count }
	}

	static let averageCounts = [5, 12, 50, 100, 500, 1000, 2000]
	static let recordCounts = [5, 12, 50, 100, 1000]

	let solveCount: Int
	let best: SingleStat?
	let worst: SingleStat?
	let newest: Solve?
	let averages: [Average]
	let trends: [TrendRange: TrendData]
	let histogram: TimeHistogram
	let days: DailyActivity
	let habits: SolvingHabits

	init(_ statistics: SolveStatistics, now: Date = .now, calendar: Calendar = .current) {
		solveCount = statistics.solveCount
		best = statistics.bestSingle
		worst = statistics.worstSingle
		newest = statistics.newestSolve
		averages = Self.averageCounts.filter { $0 <= statistics.solveCount }.map { count in
			Average(
				count: count,
				current: statistics.currentAverage(of: count)?.time,
				best: statistics.bestAverage(of: count)?.time,
				worst: statistics.worstAverage(of: count)?.time
			)
		}
		var trends: [TrendRange: TrendData] = [:]
		for range in TrendRange.allCases {
			trends[range] = TrendData(range, statistics: statistics, now: now, calendar: calendar)
		}
		self.trends = trends
		histogram = statistics.timeHistogram()
		days = DailyActivity(statistics.dailyCounts(days: 60, now: now, calendar: calendar))
		habits = SolvingHabits(statistics, now: now, calendar: calendar)
	}

	func average(of count: Int) -> Average? {
		averages.first { $0.count == count }
	}

	var nextRecordCount: Int? {
		Self.recordCounts.first { $0 > solveCount }
	}

	var newestTime: Double? {
		newest.map { $0.dnf ? -1 : $0.time }
	}
}
