import CubeDeskCore

enum StatsSheet: Identifiable {
	case events
	case records([PersonalRecord])
	case solve(id: String)
	case average(title: String, time: Double, solves: [Solve])

	var isSolve: Bool {
		if case .solve = self { return true }
		return false
	}

	var id: String {
		switch self {
		case .events: "events"
		case .records: "records"
		case .solve(let id): id
		case .average(let title, _, _): title
		}
	}

	init?(_ moment: StatRecord.Moment, _ kind: StatRecord.Kind, in statistics: SolveStatistics) {
		switch kind {
		case .single:
			let solve =
				switch moment {
				case .best: statistics.bestSingle?.solve
				case .now: statistics.newestSolve
				case .worst: statistics.worstSingle?.solve
				}
			guard let solve else { return nil }
			self = .solve(id: solve.id)
		case .average(let count):
			let average =
				switch moment {
				case .best: statistics.bestAverage(of: count)
				case .now: statistics.currentAverage(of: count)
				case .worst: statistics.worstAverage(of: count)
				}
			guard let average else { return nil }
			let name = "average of \(CountText.number(count))"
			self = .average(
				title: "\(moment == .now ? "Current" : moment.title) \(name)", time: average.time,
				solves: statistics.solves(in: average)
			)
		}
	}
}

struct StatsActions {
	var openSolve: (String) -> Void = { _ in }
	var openRecord: (StatRecord.Moment, StatRecord.Kind) -> Void = { _, _ in }
	var showRecords: ([PersonalRecord]) -> Void = { _ in }
}
