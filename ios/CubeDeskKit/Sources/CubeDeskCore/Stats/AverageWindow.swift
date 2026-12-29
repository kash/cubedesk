struct AverageWindow: Sendable {
	private let count: Int
	private let drop: Int
	private var sorted: [Double] = []
	private var keptTotal: Int64 = 0
	private var dnfCount = 0
	private var zeroCount = 0

	init(count: Int) {
		self.count = count
		drop = TrimmedMean.dropCount(for: count)
	}

	mutating func fill(with times: ArraySlice<Double>) {
		sorted = times.sorted()
		keptTotal = sorted[drop..<count - drop].reduce(0) { $0 + $1.microseconds }
		dnfCount = 0
		zeroCount = 0
		for time in sorted { track(time, by: 1) }
	}

	mutating func replace(_ old: Double, with new: Double) {
		track(old, by: -1)
		track(new, by: 1)
		keptTotal += sorted.withUnsafeMutableBufferPointer { buffer in
			Self.replace(old, with: new, in: buffer, kept: drop..<count - drop)
		}
	}

	var average: Double {
		if dnfCount > drop { return -1 }
		if zeroCount > 0 { return preciseAverage }
		return Double(keptTotal) / 1_000_000 / Double(count - 2 * drop)
	}

	var preciseAverage: Double {
		sorted.withUnsafeBufferPointer { buffer in
			TrimmedMean.value(sortedTimes: buffer, count: count, dnfCount: dnfCount)
		}
	}

	private mutating func track(_ time: Double, by change: Int) {
		if time == .infinity {
			dnfCount += change
		} else if time == 0 {
			zeroCount += change
		}
	}

	private static func replace(
		_ old: Double,
		with new: Double,
		in buffer: UnsafeMutableBufferPointer<Double>,
		kept: Range<Int>
	) -> Int64 {
		guard let base = buffer.baseAddress, old != new else { return 0 }
		let from = buffer.firstIndex(sortedNotBelow: old)
		var change: Int64 = 0

		if new > old {
			let to = buffer.firstIndex(sortedNotBelow: new) - 1
			let low = max(from, kept.lowerBound)
			let high = min(to, kept.upperBound)
			if low < high { change += buffer[high].microseconds - buffer[low].microseconds }
			if kept.contains(to) { change += new.microseconds - buffer[to].microseconds }
			(base + from).update(from: base + from + 1, count: to - from)
			buffer[to] = new
		} else {
			let to = buffer.firstIndex(sortedNotBelow: new)
			let low = max(to, kept.lowerBound - 1)
			let high = min(from, kept.upperBound - 1)
			if low < high { change += buffer[low].microseconds - buffer[high].microseconds }
			if kept.contains(to) { change += new.microseconds - buffer[to].microseconds }
			(base + to + 1).update(from: base + to, count: from - to)
			buffer[to] = new
		}
		return change
	}
}
