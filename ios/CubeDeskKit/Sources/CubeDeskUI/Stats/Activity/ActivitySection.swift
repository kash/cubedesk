import CubeDeskCore
import SwiftUI

struct ActivitySection: View {
	let years: [ActivityYear]
	let habits: SolvingHabits
	@State private var selectedYear = 0
	@State private var scrubber = Scrubber()
	@Environment(\.usesTwoColumns) private var usesTwoColumns

	private var year: ActivityYear? {
		years.first { $0.id == selectedYear } ?? years.first
	}

	var body: some View {
		if let year {
			StatsSection(title: "Activity") {
				ChoiceMenu(title: "Year", options: years.map(\.id), selection: selection) { id in
					years.first { $0.id == id }?.title ?? ""
				}
			} content: {
				VStack(alignment: .leading, spacing: Spacing.xl) {
					FigureRow(figures: [
						StatFigure(name: "day streak", value: CountText.number(habits.streaks.current.days)),
						StatFigure(name: "longest streak", value: CountText.number(habits.streaks.longest.days)),
						StatFigure(name: "days solved", value: CountText.number(habits.streaks.activeDays)),
					])
					VStack(alignment: .leading, spacing: Spacing.m) {
						ActivityWall(year: year, rows: year.weekCount > 27 ? 2 : 1, scrubber: scrubber)
						ActivityCaption(year: year, scrubber: scrubber)
					}
				}
			}
		}
	}

	private var selection: Binding<Int> {
		Binding {
			selectedYear
		} set: { year in
			Haptics.shared.select()
			scrubber.clear()
			withAnimation(Motion.fade) { selectedYear = year }
		}
	}
}

private struct ActivityCaption: View {
	let year: ActivityYear
	let scrubber: Scrubber

	var body: some View {
		let days = year.activity.days
		let day = scrubber.index.flatMap { days.indices.contains($0) ? days[$0] : nil }
		Text(day.map { "\(CountText.solves($0.count)), \(StatsDate.weekday($0.day))" } ?? year.activity.summary)
			.font(.system(.subheadline, weight: .medium).monospacedDigit())
			.foregroundStyle(day == nil ? Palette.secondaryText : Palette.text)
			.fixedSize(horizontal: false, vertical: true)
	}
}
