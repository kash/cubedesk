import CubeDeskCore
import SwiftUI

struct TotalsSection: View {
	let habits: SolvingHabits

	var body: some View {
		StatsSection("Totals", isPlain: true) { FactList(facts: facts) }
	}

	private var facts: [Fact] {
		[
			Fact(label: "Solves", value: CountText.number(habits.solveCount)),
			Fact(label: "Time spent solving", value: TimeFormat.duration(habits.totalTime, decimals: 0)),
			penalty("DNF", count: habits.dnfCount, percent: habits.dnfPercent),
			penalty("+2", count: habits.plusTwoCount, percent: habits.plusTwoPercent),
			habits.firstSolve.map { Fact(label: "First solve", value: StatsDate.day($0)) },
			habits.lastSolve.map { Fact(label: "Last solve", value: StatsDate.day($0)) },
		].compactMap(\.self)
	}

	private func penalty(_ label: String, count: Int, percent: Int) -> Fact {
		let share = percent == 0 ? "under 1%" : "\(percent)%"
		return Fact(label: label, value: CountText.number(count), detail: count > 0 ? share : nil)
	}
}
