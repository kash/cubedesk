import CubeDeskCore
import CubeDeskData

enum AverageKind: Hashable, Sendable {
	case current, best, worst

	func title(count: Int) -> String {
		switch self {
		case .current: "Average of \(CountText.number(count))"
		case .best: "Best average of \(CountText.number(count))"
		case .worst: "Worst average of \(CountText.number(count))"
		}
	}
}

enum StatsSheet: Identifiable {
	case solve(id: String)
	case average(title: String, time: Double, solves: [Solve])

	var id: String {
		switch self {
		case .solve(let id): id
		case .average(let title, _, _): title
		}
	}

	init?(_ kind: AverageKind, of count: Int, in statistics: SolveStatistics) {
		let average =
			switch kind {
			case .current: statistics.currentAverage(of: count)
			case .best: statistics.bestAverage(of: count)
			case .worst: statistics.worstAverage(of: count)
			}
		guard let average else { return nil }
		self = .average(title: kind.title(count: count), time: average.time, solves: statistics.solves(in: average))
	}
}

struct StatsActions {
	var openSolve: (String) -> Void = { _ in }
	var openAverage: (AverageKind, Int) -> Void = { _, _ in }
}
