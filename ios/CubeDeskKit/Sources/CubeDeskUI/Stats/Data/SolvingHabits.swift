import CubeDeskCore
import Foundation

struct SolvingHabits: Hashable, Sendable {
	let solveCount: Int
	let totalTime: Double
	let streaks: SolveStreaks
	let dnfCount: Int
	let dnfPercent: Int
	let plusTwoCount: Int
	let plusTwoPercent: Int
	let firstSolve: Date?
	let lastSolve: Date?

	init(_ statistics: SolveStatistics, now: Date, calendar: Calendar) {
		solveCount = statistics.solveCount
		totalTime = statistics.totalTime
		streaks = statistics.streaks(now: now, calendar: calendar)
		dnfCount = statistics.dnfCount
		dnfPercent = statistics.dnfPercent
		plusTwoCount = statistics.plusTwoCount
		plusTwoPercent = statistics.plusTwoPercent
		firstSolve = statistics.firstSolveDate
		lastSolve = statistics.lastSolveDate
	}
}
