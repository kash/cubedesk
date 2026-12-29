struct SingleTracker: Sendable {
	private(set) var best = RecordHistory(goal: .lowest, newestWinsTies: false)
	private(set) var worst = RecordHistory(goal: .highest, newestWinsTies: true)

	mutating func update(from start: Int, times: [Double]) {
		best.rewind(to: start)
		worst.rewind(to: start)
		for index in start..<times.count {
			let time = times[index]
			guard time > 0, time < .infinity else { continue }
			best.consider(time, at: index)
			worst.consider(time, at: index)
		}
	}
}
