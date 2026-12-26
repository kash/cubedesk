import CubeDeskCore
import SwiftUI

@MainActor
struct SolveContext {
	let solve: Solve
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
		case .none: return nil
		}
	}
}
