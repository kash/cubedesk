public enum PersonalBest: Hashable, Sendable {
	case single, average, singleAndAverage

	public var title: String {
		switch self {
		case .single: "New best single"
		case .average: "New best average of 5"
		case .singleAndAverage: "New best single and average"
		}
	}
}

extension SolveStatistics {
	public func personalBest(with solve: Solve) -> PersonalBest? {
		guard filter.matches(solve), solve.fromTimer else { return nil }
		let time = SolveHistory.time(of: solve)
		switch (isBestSingle(time), isBestAverageOfFive(endingWith: solve, time: time)) {
		case (true, true): return .singleAndAverage
		case (true, false): return .single
		case (false, true): return .average
		case (false, false): return nil
		}
	}

	private func isBestSingle(_ time: Double) -> Bool {
		guard let best = bestSingle, time > 0 else { return false }
		return time <= best.time
	}

	private func isBestAverageOfFive(endingWith solve: Solve, time: Double) -> Bool {
		guard let best = bestAverage(of: 5), history.insertionIndex(for: solve) == solveCount else {
			return false
		}
		var window = AverageWindow(count: 5)
		window.fill(with: history.times.suffix(4) + [time])
		let average = window.preciseAverage.flooredToMilliseconds
		return average > 0 && average < best.time
	}
}
