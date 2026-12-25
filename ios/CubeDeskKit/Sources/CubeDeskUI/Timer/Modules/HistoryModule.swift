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
			Button { model.sheet = .solve(solve.id) } label: {
				HStack(spacing: Spacing.m) {
					if typeSize < .accessibility1 {
						Text("\(number).")
							.foregroundStyle(Palette.tertiaryText)
							.frame(minWidth: 40, alignment: .leading)
					}
					Text(TimeFormat.string(solve.time, decimals: model.decimals))
						.fontWeight(.semibold)
						.foregroundStyle(solve.dnf ? Palette.red : Palette.text)
					Spacer(minLength: 0)
				}
				.contentShape(.rect)
			}
			.buttonStyle(PressFadeStyle())
			.accessibilityLabel("Solve \(number), \(TimeFormat.string(solve.time, decimals: model.decimals))")
			penalty("+2", isOn: solve.plusTwo, tint: Palette.orange, .plusTwo)
			penalty("DNF", isOn: solve.dnf, tint: Palette.red, .dnf)
			Button { model.latest.requestDelete(solve) } label: {
				Image(systemName: "xmark")
					.font(.system(size: 11, weight: .medium))
					.foregroundStyle(Palette.tertiaryText)
					.frame(width: 34, height: Self.height)
					.contentShape(.rect)
			}
			.buttonStyle(PressFadeStyle())
			.accessibilityLabel("Delete solve")
		}
		.font(.system(.footnote))
		.monospacedDigit()
		.lineLimit(1)
		.minimumScaleFactor(0.7)
		.dynamicTypeSize(...DynamicTypeSize.accessibility2)
		.padding(.leading, ModuleBox.inset)
		.padding(.trailing, Spacing.s + 2)
		.frame(minHeight: Self.height)
		.contextMenu { SolveMenu(model: model, solve: solve) }
	}

	private func penalty(_ title: String, isOn: Bool, tint: Color, _ penalty: Solve.Penalty) -> some View {
		Button { model.latest.toggle(penalty, on: solve) } label: {
			Text(title)
				.fontWeight(.medium)
				.foregroundStyle(isOn ? tint : Palette.tertiaryText)
				.padding(.horizontal, 6)
				.frame(minWidth: 38, minHeight: Self.height)
				.contentShape(.rect)
		}
		.buttonStyle(PressFadeStyle())
		.accessibilityLabel(penalty == .dnf ? "Did not finish" : "Plus two")
		.accessibilityAddTraits(isOn ? .isSelected : [])
	}
}
