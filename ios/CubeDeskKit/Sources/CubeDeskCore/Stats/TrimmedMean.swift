enum TrimmedMean {
	static func dropCount(for count: Int) -> Int {
		count < 5 ? 0 : Int(max(1, Double(count) * 0.05).rounded(.up))
	}

	static func value(sortedTimes: UnsafeBufferPointer<Double>, count: Int, dnfCount: Int) -> Double {
		let drop = dropCount(for: count)
		guard count > 0, dnfCount <= drop else { return -1 }
		let kept = sortedTimes[drop..<count - drop]
		guard let fastest = kept.first, fastest > 0 else { return -1 }
		var total = 0.0
		for time in kept { total += time }
		return total / Double(kept.count)
	}
}

extension Double {
	var flooredToMilliseconds: Double {
		(self * 1000).rounded(.down) / 1000
	}

	var microseconds: Int64 {
		guard self > 0 else { return 0 }
		return isFinite ? Int64((Swift.min(self, 1e11) * 1_000_000).rounded()) : 0
	}
}
