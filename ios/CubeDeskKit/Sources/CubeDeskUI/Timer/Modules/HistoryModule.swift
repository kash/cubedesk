import CubeDeskCore
import SwiftUI

struct HistoryModule: View {
	private static let shownCount = 100

	let model: TimerModel

	var body: some View {
		let all = model.library.solves(model.filter)
		let total = all.count
		if total == 0 {
			ModulePlaceholder(model: model, text: "Your solves will show up here")
		} else {
			ScrollView {
				LazyVStack(spacing: 0) {
					ForEach(Array(all.prefix(Self.shownCount).enumerated()), id: \.element.id) { index, solve in
						HistoryRow(model: model, solve: solve, number: total - index)
					}
				}
				.padding(.vertical, Spacing.s)
			}
			.scrollIndicators(.hidden)
		}
	}
}

private struct HistoryRow: View {
	private static let height: CGFloat = 30

	let model: TimerModel
	let solve: Solve
	let number: Int
	@Environment(\.dynamicTypeSize) private var typeSize

	var body: some View {
		HStack(spacing: 0) {
			if typeSize < .accessibility1 {
				Text("\(number).")
					.foregroundStyle(Palette.tertiaryText)
					.frame(minWidth: 40, alignment: .leading)
					.padding(.trailing, Spacing.m)
					.accessibilityHidden(true)
			}
			Text(TimeFormat.string(solve.time, decimals: model.decimals))
				.fontWeight(.semibold)
				.foregroundStyle(solve.dnf ? Palette.red : Palette.text)
				.accessibilityLabel("Solve \(number), \(TimeFormat.string(solve.time, decimals: model.decimals))")
			if solve.plusTwo {
				Text("+2").foregroundStyle(Palette.orange).padding(.leading, Spacing.s)
			} else if solve.dnf {
				Text(TimeFormat.string(solve.rawTime, decimals: model.decimals))
					.foregroundStyle(Palette.secondaryText)
					.padding(.leading, Spacing.s)
			}
			Spacer(minLength: Spacing.s)
			if let start = solve.startedAt {
				Text(DayText.time(start)).foregroundStyle(Palette.secondaryText)
			}
		}
		.font(.footnote)
		.monospacedDigit()
		.lineLimit(1)
		.minimumScaleFactor(0.7)
		.dynamicTypeSize(...DynamicTypeSize.accessibility2)
		.padding(.horizontal, ModuleBox.inset)
		.frame(minHeight: Self.height)
		.accessibilityElement(children: .combine)
		.moduleValue { model.sheet = .solve(solve.id) }
		.contextMenu { SolveMenu(model: model, solve: solve) }
	}
}
