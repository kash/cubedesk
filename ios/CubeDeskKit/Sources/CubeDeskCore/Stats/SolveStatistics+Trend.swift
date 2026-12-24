extension SolveStatistics {
	private static let trendGroups = 50

	public func trend() -> [TrendPoint] {
		let isCompleted = { (time: Double) in time > 0 && time < .infinity }
		let completedCount = sortedTimes.count - sortedTimes.firstIndex(sortedAbove: 0)
		let groupSize = completedCount / Self.trendGroups
		var points: [TrendPoint] = []
		var total = 0.0
		var groupCount = 0
		var remaining = completedCount

		for (index, time) in history.times.enumerated() where isCompleted(time) {
			groupCount += 1
			remaining -= 1
			total += time
			if groupCount < groupSize && remaining > 0 { continue }
			points.append(point(at: index, time: total / Double(groupCount)))
			total = 0
			groupCount = 0
		}
		return points
	}

	public func rollingAverages(of count: Int, maximumPoints: Int = 300) -> [TrendPoint] {
		guard count >= 3, solveCount >= count, maximumPoints >= 2 else { return [] }
		let available = solveCount - count + 1
		let pointCount = min(available, maximumPoints)
		var window = AverageWindow(count: count)

		return (0..<pointCount).compactMap { position in
			let offset = pointCount == 1 ? 0 : position * (available - 1) / (pointCount - 1)
			let end = offset + count
			window.fill(with: history.times[offset..<end])
			let average = window.preciseAverage
			return average > 0 ? point(at: end - 1, time: average.flooredToMilliseconds) : nil
		}
	}

	private func point(at index: Int, time: Double) -> TrendPoint {
		TrendPoint(solveNumber: index + 1, time: time, date: history.date(at: index))
	}
}
