import CubeDeskCore
import Foundation

struct OverviewReport: Sendable {
	let habits: SolvingHabits
	let today: Int
	let growth: GrowthData?
	let years: [ActivityYear]
	let events: EventBreakdown

	init(
		_ statistics: SolveStatistics, solves: [Solve], events: [EventType], now: Date = .now,
		calendar: Calendar = .current
	) {
		habits = SolvingHabits(statistics, now: now, calendar: calendar)
		today = statistics.dailyCounts(days: 1, now: now, calendar: calendar).last?.count ?? 0
		growth = GrowthData(statistics, now: now)
		years = ActivityYear.all(in: statistics, now: now, calendar: calendar)
		self.events = EventBreakdown(solvesNewestFirst: solves, events: events)
	}
}
