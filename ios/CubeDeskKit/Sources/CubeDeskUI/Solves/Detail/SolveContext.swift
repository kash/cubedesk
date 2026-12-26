import CubeDeskCore
import CubeDeskData
import SwiftUI

@MainActor
struct SolveContext {
	let solve: Solve
	let library: Library
	let decimals: Int

	var text: Text {
		let lead = (solve.endedAt ?? solve.startedAt).map { "\(DayText.title($0)) at \(DayText.time($0))" }
		guard let note else { return Text(lead ?? "No date") }
		return Text("\(lead.map { "\($0), " } ?? "")\(note)")
	}

	private var note: Text? {
		let raw = TimeFormat.string(solve.rawTime, decimals: decimals)
		switch solve.penalty {
		case .plusTwo: return Text("\(raw) plus 2 seconds")
		case .dnf: return Text("stopped at \(raw)")
		case .none: break
		}
		if isBestSingle { return Text("your best single").foregroundStyle(Palette.best) }
		guard let average = averageBefore, average > 0 else { return nil }
		let change = solve.time - average
		let amount = TimeFormat.string(abs(change), decimals: decimals)
		return change < 0
			? Text("\(amount) faster than your ao5").foregroundStyle(Palette.green) : Text("\(amount) slower than your ao5")
	}

	private var isBestSingle: Bool {
		guard solve.fromTimer, solve.time > 0 else { return false }
		return !library.solves(SolveFilter(eventType: solve.eventType)).contains { other in
			guard !other.dnf, other.time > 0 else { return false }
			return other.time < solve.time || (other.time == solve.time && Solve.isNewer(solve, other))
		}
	}

	private var averageBefore: Double? {
		let filter = SolveFilter(eventType: solve.eventType, sessionID: solve.sessionID)
		let solves = library.solves(filter)
		var low = 0
		var high = solves.count
		while low < high {
			let middle = (low + high) / 2
			if Solve.isNewer(solves[middle], solve) { low = middle + 1 } else { high = middle }
		}
		guard low + 5 < solves.count, solves[low].id == solve.id else { return nil }
		return SolveStatistics(solvesNewestFirst: Array(solves[low + 1...low + 5]), filter: filter)
			.currentAverage(of: 5)?.time
	}
}
