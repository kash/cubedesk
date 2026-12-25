import CubeDeskCore
import SwiftUI

struct AverageSolveRow: View {
	let solve: Solve
	let isDropped: Bool
	let decimals: Int
	@Environment(\.dynamicTypeSize) private var typeSize

	var body: some View {
		let layout = typeSize.isAccessibilitySize
			? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.s))
			: AnyLayout(HStackLayout(spacing: Spacing.m))
		layout {
			time.frame(minWidth: 112, alignment: .leading)
			if !solve.scramble.isEmpty {
				let count = ScrambleToken.tokens(solve.scramble).count
				MovesGrid(moves: solve.scramble, columns: count > 30 ? 11 : 10, fontSize: 14)
					.opacity(isDropped ? 0.45 : 0.68)
			} else {
				Spacer(minLength: 0)
			}
		}
		.padding(.vertical, Spacing.m)
		.frame(maxWidth: .infinity, minHeight: 66, alignment: .leading)
		.contentShape(.rect)
		.accessibilityElement(children: .combine)
		.accessibilityHint(isDropped ? "Not counted in the average" : "")
	}

	private var time: some View {
		HStack(alignment: .firstTextBaseline, spacing: 1) {
			Text(TimeFormat.string(solve.time, decimals: decimals))
				.numerals(34)
				.foregroundStyle(solve.dnf ? Palette.danger : Palette.text)
				.overlay(alignment: .leadingFirstTextBaseline) {
					if isDropped { parenthesis("(").alignmentGuide(.leading) { $0[.trailing] + 1 } }
				}
			if isDropped { parenthesis(")") }
			if solve.penalty == .plusTwo {
				Text("+2")
					.font(.system(.footnote, weight: .semibold))
					.foregroundStyle(Palette.orange)
					.padding(.leading, 5)
			}
		}
		.lineLimit(1)
		.opacity(isDropped ? 0.5 : 1)
	}

	private func parenthesis(_ text: String) -> some View {
		Text(text).numerals(34, weight: .regular).foregroundStyle(Palette.text)
	}
}
