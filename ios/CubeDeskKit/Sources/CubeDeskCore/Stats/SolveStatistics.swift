import Foundation

public struct SolveStatistics: Sendable {
	private enum Part {
		case sortedTimes([Double])
		case tracker(AverageTracker)
	}

	private static let parallelSolveCount = 2000

	public let filter: SolveFilter

	var history = SolveHistory()
	var sortedTimes: [Double] = []
	var totals = SolveTotals()
	var singles = SingleTracker()
	var averages: [AverageTracker] = []

	public init(solvesNewestFirst solves: [Solve], filter: SolveFilter, averageCounts: Set<Int> = []) {
		self.filter = filter
		history.reserveCapacity(solves.count)
		for solve in solves.reversed() where filter.matches(solve) {
			history.append(solve)
			totals.add(solve)
		}
		let times = history.times
		let counts = Self.largestFirst(averageCounts)
		let parts = Parallel.map(counts.count + 1, when: times.count >= Self.parallelSolveCount) { index in
			index < counts.count
				? Part.tracker(AverageTracker(count: counts[index], times: times))
				: Part.sortedTimes(times.filter { $0 < .infinity }.sorted())
		}
		for part in parts {
			switch part {
			case .sortedTimes(let sorted): sortedTimes = sorted
			case .tracker(let tracker): averages.append(tracker)
			}
		}
		singles.update(from: 0, times: times)
	}

	public var trackedAverageCounts: Set<Int> { Set(averages.map(\.count)) }

	public mutating func track(_ averageCounts: Set<Int>) {
		let times = history.times
		let counts = Self.largestFirst(averageCounts.subtracting(trackedAverageCounts))
		averages += Parallel.map(counts.count, when: times.count >= Self.parallelSolveCount) { index in
			AverageTracker(count: counts[index], times: times)
		}
	}

	private static func largestFirst(_ averageCounts: Set<Int>) -> [Int] {
		averageCounts.filter { $0 >= 3 }.sorted(by: >)
	}

	public var solveCount: Int { history.count }

	public var totalTime: Double { totals.time }

	public var dnfCount: Int { totals.dnfCount }

	public var dnfPercent: Int { percent(totals.dnfCount) }

	public var plusTwoCount: Int { totals.plusTwoCount }

	public var plusTwoPercent: Int { percent(totals.plusTwoCount) }

	public var newestSolve: Solve? { history.solves.last }

	public var firstSolveDate: Date? { history.date(at: history.firstDatedIndex) }

	public var lastSolveDate: Date? { history.date(at: solveCount - 1) }

	public var bestSingle: SingleStat? { single(singles.best.current) }

	public var worstSingle: SingleStat? { single(singles.worst.current) }

	public var overallAverage: AverageStat? {
		guard solveCount >= 3 else { return nil }
		let average = sortedTimes.withUnsafeBufferPointer { times in
			TrimmedMean.value(sortedTimes: times, count: solveCount, dnfCount: solveCount - times.count)
		}
		return AverageStat(time: average.flooredToMilliseconds, solveCount: solveCount, start: 0)
	}

	public func currentAverage(of count: Int) -> AverageStat? {
		guard count >= 3, solveCount >= count else { return nil }
		if let tracker = averages.first(where: { $0.count == count }) { return tracker.current }
		var window = AverageWindow(count: count)
		window.fill(with: history.times.suffix(count))
		let time = window.preciseAverage.flooredToMilliseconds
		return AverageStat(time: time, solveCount: count, start: solveCount - count)
	}

	public func bestAverage(of count: Int) -> AverageStat? { tracker(for: count)?.bestStat }

	public func worstAverage(of count: Int) -> AverageStat? { tracker(for: count)?.worstStat }

	public func solves(in average: AverageStat) -> [Solve] {
		history.solves[average.start..<average.start + average.solveCount].reversed()
	}

	private func tracker(for count: Int) -> AverageTracker? {
		guard count >= 3, solveCount >= count else { return nil }
		return averages.first { $0.count == count } ?? AverageTracker(count: count, times: history.times)
	}

	private func single(_ record: RecordHistory.Record?) -> SingleStat? {
		record.map { SingleStat(time: $0.value.flooredToMilliseconds, solve: history.solves[$0.index]) }
	}

	private func percent(_ count: Int) -> Int {
		solveCount > 0 ? Int((Double(count) / Double(solveCount) * 100).rounded(.down)) : 0
	}
}
