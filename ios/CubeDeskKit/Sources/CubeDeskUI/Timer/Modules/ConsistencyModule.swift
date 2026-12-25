import CubeDeskCore
import SwiftUI

struct ConsistencyModule: View {
	private static let days = 14

	let model: TimerModel

	var body: some View {
		let days = model.library.statistics(model.filter).value?.dailyCounts(days: Self.days) ?? []
		let today = days.last?.count ?? 0
		ModuleFrame(title: "Solves per day", detail: today > 0 ? "\(CountText.number(today)) today" : nil) {
			if days.contains(where: { $0.count > 0 }) {
				Button { model.app.tab = .stats } label: {
					ModuleBars(bars: days.enumerated().map { bar(for: $1, at: $0) })
				}
				.buttonStyle(.plain)
			} else {
				ModulePlaceholder(model: model, text: "No solves in the last two weeks")
			}
		}
	}

	private func bar(for day: DayCount, at index: Int) -> ModuleBars.Bar {
		let isToday = index == Self.days - 1
		let label = isToday ? "Today" : (Self.days - 1 - index).isMultiple(of: 4) ? DateText.monthDay(day.day) : ""
		return ModuleBars.Bar(
			id: index, value: day.count, label: label, isHighlighted: isToday,
			description: "\(DateText.monthDay(day.day)), \(CountText.solves(day.count))"
		)
	}
}
