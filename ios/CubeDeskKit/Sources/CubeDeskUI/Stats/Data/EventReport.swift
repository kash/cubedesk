import CubeDeskCore
import Foundation

struct EventReport: Sendable {
	static let averageCounts = [5, 12, 50, 100, 500, 1000, 2000]
	private static let goals = [5, 12, 50, 100, 1000]

	let solveCount: Int
	let single: StatRecord
	let averages: [StatRecord]
	let trends: [TrendRange: TrendData]
	let histogram: TimeHistogram?
	let records: [PersonalRecord]
	let years: [ActivityYear]
	let habits: SolvingHabits

	init(_ statistics: SolveStatistics, now: Date = .now, calendar: Calendar = .current) {
		var statistics = statistics
		statistics.track(Set(Self.averageCounts))
		solveCount = statistics.solveCount
		single = StatRecord(
			kind: .single, best: statistics.bestSingle?.time,
			now: statistics.newestSolve.map { $0.dnf ? -1 : $0.time }, worst: statistics.worstSingle?.time
		)
		averages = Self.averageCounts.filter { $0 <= statistics.solveCount }.map { count in
			StatRecord(
				kind: .average(count), best: statistics.bestAverage(of: count)?.time,
				now: statistics.currentAverage(of: count)?.time, worst: statistics.worstAverage(of: count)?.time
			)
		}
		trends = Dictionary(uniqueKeysWithValues: TrendRange.allCases.compactMap { range in
			TrendData(range, statistics: statistics, now: now, calendar: calendar).map { (range, $0) }
		})
		histogram = statistics.timeHistogram()
		records = PersonalRecord.history(in: statistics)
		years = ActivityYear.all(in: statistics, now: now, calendar: calendar)
		habits = SolvingHabits(statistics, now: now, calendar: calendar)
	}

	var nextAverageCount: Int? {
		Self.goals.first { $0 > solveCount }
	}

	var steadyAverage: Double? {
		[100, 12, 5].lazy.compactMap { count in averages.first { $0.kind == .average(count) }?.now }.first { $0 > 0 }
	}
}
