extension SolveStatistics {
	public static let distributionColumnOptions = 4...10

	public func timeDistribution(columns: Int = 10) -> [TimeBucket] {
		let times = completedTimes
		guard columns > 0, let fastest = times.first, let slowest = times.last else { return [] }
		let low = fastest.rounded(.down)
		let high = max(low + 1, slowest.rounded(.up))
		let width = ((high - low) / Double(columns) * 100).rounded(.down) / 100

		var start = times.startIndex
		return (0..<columns).map { index in
			let isLast = index == columns - 1
			let bucketLow = low + Double(index) * width
			let bucketHigh = isLast ? high : bucketLow + width
			let end = isLast ? times.endIndex : max(start, times.firstIndex(sortedNotBelow: bucketHigh))
			defer { start = end }
			let label = "\(Self.shortLabel(bucketLow))-\(Self.shortLabel(bucketHigh))"
			return TimeBucket(index: index, low: bucketLow, high: bucketHigh, count: end - start, label: label)
		}
	}

	public func sessionDistribution(columns: Int = 6) -> [TimeBucket] {
		let times = completedTimes
		guard columns > 0, let fastest = times.first, let slowest = times.last else { return [] }
		let low = fastest.rounded(.down)
		let width = (max(low + 1, slowest.rounded(.up)) - low) / Double(columns)

		var counts = Array(repeating: 0, count: columns)
		for time in times { counts[min(columns - 1, Int((time - low) / width))] += 1 }
		return counts.enumerated().map { index, count in
			let bucketLow = low + Double(index) * width
			let bucketHigh = low + Double(index + 1) * width
			let label = "\(TimeFormat.string(bucketLow, decimals: 1))–\(TimeFormat.string(bucketHigh, decimals: 1))"
			return TimeBucket(index: index, low: bucketLow, high: bucketHigh, count: count, label: label)
		}
	}

	private var completedTimes: ArraySlice<Double> {
		sortedTimes[sortedTimes.firstIndex(sortedAbove: 0)...]
	}

	private static func shortLabel(_ time: Double) -> String {
		let showsDecimal = time < 10 && time.rounded(.down) != time
		return TimeFormat.string(time, decimals: showsDecimal ? 1 : 0)
	}
}
