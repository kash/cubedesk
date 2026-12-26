import Foundation

extension SolveStatistics {
	public var singleRecords: [TrendPoint] {
		singles.best.records.map { point(at: $0.index, time: $0.value.flooredToMilliseconds) }
	}

	public func solve(number: Int) -> Solve? {
		history.solves.indices.contains(number - 1) ? history.solves[number - 1] : nil
	}

	public func solveCount(since date: Date) -> Int {
		solveCount - history.dates.firstIndex(sortedNotBelow: date.timeIntervalSinceReferenceDate)
	}

	public func sampledSolves(last count: Int, maximumPoints: Int = 400) -> [TrendPoint] {
		let available = min(max(count, 0), solveCount)
		let pointCount = min(available, max(maximumPoints, 2))
		let start = solveCount - available
		return (0..<pointCount).map { position in
			let index = start + (pointCount == 1 ? 0 : position * (available - 1) / (pointCount - 1))
			let time = history.times[index]
			return point(at: index, time: time < .infinity ? time : -1)
		}
	}

	public func averages(of count: Int, endingAt points: [TrendPoint]) -> [Double?] {
		var window = AverageWindow(count: count)
		return points.map { point in
			guard count >= 3, point.solveNumber >= count, point.solveNumber <= solveCount else { return nil }
			window.fill(with: history.times[point.solveNumber - count..<point.solveNumber])
			return window.preciseAverage.flooredToMilliseconds
		}
	}
}
