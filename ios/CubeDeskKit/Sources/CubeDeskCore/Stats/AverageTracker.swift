struct AverageTracker: Sendable {
	let count: Int
	private var window: AverageWindow
	private var best = RecordHistory(goal: .lowest, newestWinsTies: true)
	private var worst = RecordHistory(goal: .highest, newestWinsTies: true)
	private var trackedCount = 0

	init(count: Int, times: [Double]) {
		self.count = count
		window = AverageWindow(count: count)
		advance(through: times)
	}

	mutating func update(from start: Int, times: [Double]) {
		if trackedCount > start {
			best.rewind(to: start)
			worst.rewind(to: start)
			trackedCount = start >= count ? start : 0
			if start >= count { window.fill(with: times[start - count..<start]) }
		}
		advance(through: times)
	}

	var current: AverageStat? {
		trackedCount >= count ? stat(time: window.preciseAverage, end: trackedCount - 1) : nil
	}

	var bestStat: AverageStat? {
		best.current.map { stat(time: $0.value, end: $0.index) }
	}

	var worstStat: AverageStat? {
		worst.current.map { stat(time: $0.value, end: $0.index) }
	}

	private mutating func advance(through times: [Double]) {
		guard times.count >= count else { return }
		if trackedCount < count {
			window.fill(with: times[0..<count])
			trackedCount = count
			record()
		}
		while trackedCount < times.count {
			window.replace(times[trackedCount - count], with: times[trackedCount])
			trackedCount += 1
			record()
		}
	}

	private mutating func record() {
		let average = window.average
		guard average > 0 else { return }
		best.consider(average, at: trackedCount - 1)
		worst.consider(average, at: trackedCount - 1)
	}

	private func stat(time: Double, end: Int) -> AverageStat {
		AverageStat(time: time.flooredToMilliseconds, solveCount: count, start: end - count + 1)
	}
}
