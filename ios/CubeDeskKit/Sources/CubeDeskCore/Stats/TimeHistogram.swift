public struct TimeHistogram: Hashable, Sendable {
	public struct Stop: Hashable, Sendable {
		public let time: Double
		public let column: Int
		public let countUnder: Int
	}

	public let low: Double
	public let step: Double
	public let counts: [Int]
	public let stops: [Stop]
	public let stopStep: Double
	public let total: Int

	public var largestCount: Int { counts.max() ?? 0 }

	public func position(of time: Double) -> Double {
		min(max((time - low) / step, 0), Double(counts.count))
	}

	public func stop(notAbove time: Double) -> Int? {
		stops.lastIndex { $0.time <= time } ?? stops.indices.first
	}
}

extension SolveStatistics {
	public func timeHistogram(maximumColumns: Int = 76, maximumStops: Int = 14) -> TimeHistogram? {
		let times = sortedTimes[sortedTimes.firstIndex(sortedAbove: 0)...]
		guard let fastest = times.first, let slowest = times.last else { return nil }
		let middle = (low: times[quantile: 0.25], high: times[quantile: 0.75])
		let reach = max(3 * (middle.high - middle.low), middle.high * 0.1)
		let low = max(fastest, min(times[quantile: 0.01], middle.low) - reach / 3)
		let high = min(slowest, max(times[quantile: 0.97], middle.high) + reach / 3)
		let step = TimeScale.step(for: high - low, maximumCount: maximumColumns - 2)
		let position = { (time: Double) in (min(time, 1e12) / step + 1e-9).rounded(.down) }
		let edge = { (index: Double) in (index * step * 100).rounded() / 100 }
		let first = position(low)
		let last = position(high)

		var ends: [Int] = [times.startIndex]
		for index in stride(from: first + 1, through: last, by: 1) {
			ends.append(times.firstIndex(sortedNotBelow: edge(index)))
		}
		ends.append(times.endIndex)

		let stopStep = TimeScale.step(for: high - low, maximumCount: maximumStops, multipleOf: step)
		let stops = stride(from: 1, to: ends.count - 1, by: 1).compactMap { column -> TimeHistogram.Stop? in
			let time = edge(first + Double(column))
			let ratio = time / stopStep
			guard abs(ratio - ratio.rounded()) < 1e-6 else { return nil }
			return TimeHistogram.Stop(time: time, column: column, countUnder: ends[column] - times.startIndex)
		}
		return TimeHistogram(
			low: edge(first), step: step, counts: zip(ends.dropFirst(), ends).map { $0 - $1 }, stops: stops,
			stopStep: stopStep, total: times.count
		)
	}
}

extension ArraySlice<Double> {
	fileprivate subscript(quantile fraction: Double) -> Double {
		self[startIndex + Int(Double(count - 1) * fraction)]
	}
}
