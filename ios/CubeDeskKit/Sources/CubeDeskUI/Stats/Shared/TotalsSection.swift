import CubeDeskCore
import SwiftUI

struct TotalsSection: View {
	let habits: SolvingHabits
	var showsFigures = true

	var body: some View {
		StatsSection("Totals") {
			VStack(alignment: .leading, spacing: Spacing.m) {
				if showsFigures {
					FigureRow(figures: [
						StatFigure(name: habits.solveCount == 1 ? "solve" : "solves", value: CountText.number(habits.solveCount)),
						StatFigure(name: "time spent solving", value: TimeFormat.duration(habits.totalTime, decimals: 0)),
					])
				}
				FactList(facts: facts)
			}
		}
	}

	private var facts: [Fact] {
		[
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
