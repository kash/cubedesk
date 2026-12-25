public struct TimeHistogram: Hashable, Sendable {
	public let buckets: [TimeBucket]
	public let total: Int
	public let isOpenBelow: Bool
	public let isOpenAbove: Bool

	public var largest: TimeBucket? { buckets.max { $0.count < $1.count } }

	public func countUnder(_ time: Double) -> Int {
		buckets.lazy.filter { $0.high <= time }.reduce(0) { $0 + $1.count }
	}
}

extension SolveStatistics {
	public func timeHistogram(maximumColumns: Int = 16) -> TimeHistogram {
		let times = sortedTimes[sortedTimes.firstIndex(sortedAbove: 0)...]
		guard let fastest = times.first, let slowest = times.last else {
			return TimeHistogram(buckets: [], total: 0, isOpenBelow: false, isOpenAbove: false)
		}
		let middle = (low: times[quantile: 0.25], high: times[quantile: 0.75])
		let reach = max(3 * (middle.high - middle.low), middle.high * 0.1)
		let common = (
			low: max(times[quantile: 0.01], middle.low - reach),
			high: min(times[quantile: 0.97], middle.high + reach)
		)
		let step = TimeScale.step(for: common.high - common.low, maximumCount: maximumColumns - 3)
		let position = { (time: Double) in Int((min(time, 1e12) / step).rounded(.down)) }
		var first = position(common.low)
		var last = position(common.high)
		let extremes = (first: position(fastest), last: position(slowest))
		let isOpenBelow = extremes.first < first - 1
		let isOpenAbove = extremes.last > last + 1
		first = isOpenBelow ? first - 1 : extremes.first
		last = isOpenAbove ? last + 1 : extremes.last

		let decimals = TimeScale.decimals(for: step)
		var start = times.startIndex
		let buckets = (first...last).enumerated().map { index, position in
			let low = Double(position) * step
			let high = Double(position + 1) * step
			let isTail = isOpenAbove && position == last
			let end = isTail ? times.endIndex : max(start, times.firstIndex(sortedNotBelow: high))
			defer { start = end }
			let label =
				if isTail {
					"\(TimeFormat.string(low, decimals: decimals)) or more"
				} else if isOpenBelow, position == first {
					"Under \(TimeFormat.string(high, decimals: decimals))"
				} else {
					"\(TimeFormat.string(low, decimals: decimals)) to \(TimeFormat.string(high, decimals: decimals))"
				}
			return TimeBucket(index: index, low: low, high: high, count: end - start, label: label)
		}
		return TimeHistogram(
			buckets: buckets, total: times.count, isOpenBelow: isOpenBelow, isOpenAbove: isOpenAbove
		)
	}
}

extension ArraySlice<Double> {
	fileprivate subscript(quantile fraction: Double) -> Double {
		self[startIndex + Int(Double(count - 1) * fraction)]
	}
}
