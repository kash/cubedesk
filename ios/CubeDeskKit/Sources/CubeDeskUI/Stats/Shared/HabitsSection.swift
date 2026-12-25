import CubeDeskCore
import SwiftUI

struct HabitsSection: View {
	let habits: SolvingHabits
	var eventCount: Int?

	var body: some View {
		StatsSection("Details") {
			FactList(facts: eventCount == nil ? totals + facts : facts)
		}
	}

	private var totals: [Fact] {
		[
			Fact(label: "Solves", value: CountText.number(habits.solveCount)),
			Fact(label: "Time spent", value: TimeFormat.duration(habits.totalTime)),
			Fact(label: "Current streak", value: CountText.days(habits.streaks.current.days)),
			Fact(label: "Longest streak", value: CountText.days(habits.streaks.longest.days)),
		]
	}

	private var facts: [Fact] {
		[
			eventCount.map { Fact(label: "Events solved", value: CountText.number($0)) },
			Fact(label: "Days with solves", value: CountText.number(habits.streaks.activeDays)),
			penalty("DNFs", count: habits.dnfCount, percent: habits.dnfPercent),
			penalty("+2s", count: habits.plusTwoCount, percent: habits.plusTwoPercent),
			habits.firstSolve.map { Fact(label: "First solve", value: StatsDate.day($0)) },
			habits.lastSolve.map { Fact(label: "Last solve", value: StatsDate.day($0)) },
		].compactMap(\.self)
	}

	private func penalty(_ label: String, count: Int, percent: Int) -> Fact {
		let share = count > 0 && percent == 0 ? "under 1%" : "\(percent)%"
		return Fact(label: label, value: CountText.number(count), detail: count > 0 ? share : nil)
	}
}
