import CubeDeskCore
import Foundation
import Testing

struct StatsGoldenTests {
	private static let golden = try! StatsGolden.load()
	private static let averageCounts: Set<Int> = [3, 5, 12, 50, 100]

	private var calendar: Calendar {
		var calendar = Calendar(identifier: .gregorian)
		calendar.timeZone = TimeZone(identifier: Self.golden.timeZone) ?? .gmt
		return calendar
	}

	@Test func formattedTimesMatchTheWeb() {
		for row in Self.golden.times {
			#expect(TimeFormat.string(row.seconds, decimals: row.decimals) == row.text)
		}
		#expect(TimeFormat.string(nil) == "-")
		#expect(TimeFormat.string(59.9996) == "1:00.00")
		#expect(TimeFormat.string(69.9996) == "1:10.00")
	}

	@Test func parsedEntriesMatchTheWeb() {
		for row in Self.golden.entries {
			#expect(EnteredTime.parse(row.text, requirePeriod: row.requirePeriod) == row.expected, "\(row.text)")
		}
	}

	@Test func keypadReadsPackedDigits() {
		var keypad = TimeKeypad()
		"1234".forEach { keypad.press($0) }
		#expect(keypad.preview() == "12.34")
		keypad.press("5")
		#expect(keypad.preview() == "1:23.45")
		keypad.plusTwo = true
		#expect(keypad.entry == EnteredTime(seconds: 83.45, plusTwo: true))
		keypad.clear()
		keypad.press("0")
		#expect(keypad.entry == nil && !keypad.isInvalid)
		keypad.dnf = true
		#expect(keypad.entry?.dnf == true)
	}

	@Test(arguments: golden.histories.indices)
	func statisticsMatchTheWeb(index: Int) {
		let history = Self.golden.histories[index]
		let statistics = SolveStatistics(
			solvesNewestFirst: history.solves.reversed(),
			filter: SolveFilter(eventType: "333"),
			averageCounts: Self.averageCounts
		)

		for (count, expected) in history.averages {
			let actual = [
				statistics.currentAverage(of: count),
				statistics.bestAverage(of: count),
				statistics.worstAverage(of: count),
			]
			let found = actual.map { $0.map { StatsGolden.Stat($0.time, statistics.solves(in: $0)[0]) } }
			#expect(found == expected, "average of \(count)")
		}
		#expect(statistics.overallAverage?.time == history.overall)
		#expect(statistics.bestSingle.map { StatsGolden.Stat($0.time, $0.solve) } == history.best)
		#expect(statistics.worstSingle.map { StatsGolden.Stat($0.time, $0.solve) } == history.worst)
		#expect(history.counts == [
			statistics.solveCount, statistics.dnfCount, statistics.dnfPercent,
			statistics.plusTwoCount, statistics.plusTwoPercent,
		])
		#expect(TimeFormat.string(statistics.totalTime) == history.total)

		let distribution = statistics.timeDistribution(columns: history.bins)
		#expect(distribution.map(\.label) == history.distributionLabels)
		#expect(distribution.map(\.count) == history.distributionCounts)
		#expect(statistics.sessionDistribution(columns: history.bins).map(\.count) == history.sessionDistribution)
		#expect(statistics.trend().map(\.time) == history.trend)
		#expect(statistics.dailyCounts(days: 30, now: history.now, calendar: calendar).map(\.count) == history.days)

		let streaks = statistics.streaks(now: history.now, calendar: calendar)
		#expect(history.streak == [
			streaks.current.days, streaks.current.solveCount,
			streaks.longest.days, streaks.longest.solveCount, streaks.averageSolvesPerStreak,
		])
	}

	@Test(arguments: golden.histories.indices)
	func histogramMatchesACount(index: Int) throws {
		let statistics = SolveStatistics(
			solvesNewestFirst: Self.golden.histories[index].solves.reversed(), filter: SolveFilter(eventType: "333")
		)
		let times = Self.golden.histories[index].solves
			.filter { statistics.filter.matches($0) && !$0.dnf && $0.time > 0 }.map(\.time)
		guard let histogram = statistics.timeHistogram() else {
			#expect(times.isEmpty)
			return
		}
		#expect(histogram.total == times.count && histogram.counts.reduce(0, +) == times.count)
		for stop in histogram.stops {
			#expect(stop.countUnder == times.count { $0 < stop.time })
			#expect(stop.countUnder == histogram.counts.prefix(stop.column).reduce(0, +))
		}
	}

	@Test(arguments: golden.histories.indices)
	func editsMatchARebuild(index: Int) {
		var solves = Self.golden.histories[index].solves
		var statistics = SolveStatistics(
			solvesNewestFirst: [], filter: SolveFilter(eventType: "333"), averageCounts: Self.averageCounts
		)
		var personalBests: [StatsGolden.PersonalBestEvent] = []
		for (index, solve) in solves.enumerated() {
			if let kind = statistics.personalBest(with: solve) { personalBests.append(.init(index: index, kind: kind)) }
			let isInserted = statistics.insert(solve)
			#expect(isInserted)
		}
		#expect(personalBests == Self.golden.histories[index].personalBests)
		expectRebuild(of: solves, matches: statistics)

		for (step, penalty) in [Solve.Penalty.dnf, .plusTwo, .none, .dnf].enumerated() {
			let position = solves.count - 1 - (step * 7) % solves.count
			let old = solves[position]
			solves[position].penalty = penalty
			let isReplaced = statistics.replace(old, with: solves[position])
			#expect(isReplaced)
			expectRebuild(of: solves, matches: statistics)
		}
		let isRemoved = statistics.remove(solves.remove(at: solves.count / 2))
		#expect(isRemoved)
		expectRebuild(of: solves, matches: statistics)
	}

	private func expectRebuild(of solves: [Solve], matches statistics: SolveStatistics) {
		let rebuilt = SolveStatistics(
			solvesNewestFirst: solves.reversed(), filter: statistics.filter, averageCounts: Self.averageCounts
		)
		#expect(statistics.solveCount == rebuilt.solveCount && statistics.totalTime == rebuilt.totalTime)
		#expect(statistics.bestSingle == rebuilt.bestSingle && statistics.worstSingle == rebuilt.worstSingle)
		#expect(statistics.overallAverage == rebuilt.overallAverage)
		for count in Self.averageCounts {
			#expect(statistics.currentAverage(of: count) == rebuilt.currentAverage(of: count))
			#expect(statistics.bestAverage(of: count) == rebuilt.bestAverage(of: count))
			#expect(statistics.worstAverage(of: count) == rebuilt.worstAverage(of: count))
		}
	}
}
