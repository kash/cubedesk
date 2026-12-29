import CubeDeskCore
import Foundation
import Testing

@testable import CubeDeskData

@MainActor
@Suite struct LiveStatisticsTests {
	private final class Box {
		var solves: [Solve] = []
	}

	private func solve(_ time: Double, at second: Double) -> Solve {
		let date = Date(timeIntervalSince1970: second)
		return Solve(rawTime: time, eventType: "333", scramble: "", sessionID: "a", startedAt: date, endedAt: date)
	}

	@Test func keepsChangesMadeWhileRebuilding() async throws {
		let box = Box()
		let store = StatisticsStore { filter in box.solves.filter(filter.matches) }
		let filter = SolveFilter(eventType: "333")
		box.solves = (0..<50).reversed().map { solve(10, at: Double($0)) }
		let live = store.live(filter, averages: [])
		while !live.isUpToDate { await Task.yield() }

		box.solves = (0..<20_000).reversed().map { solve(5 + Double($0 % 9), at: Double($0)) }
		store.invalidate()
		_ = store.live(filter, averages: [50])
		for second in 0..<3 {
			let new = solve(4, at: Double(30_000 + second))
			box.solves.insert(new, at: 0)
			store.apply([SolveIndex.Change(old: nil, new: new)])
		}
		#expect(!live.isUpToDate)
		while !live.isUpToDate { await Task.yield() }

		let value = try #require(live.value)
		let expected = SolveStatistics(solvesNewestFirst: box.solves, filter: filter, averageCounts: [5, 50])
		#expect(value.solveCount == 20_003)
		#expect(value.trackedAverageCounts.contains(50))
		#expect(value.bestAverage(of: 5) == expected.bestAverage(of: 5))
		#expect(value.currentAverage(of: 50) == expected.currentAverage(of: 50))
	}
}
