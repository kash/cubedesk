import CubeDeskCore
import SwiftUI

struct AverageSolveRow: View {
	private static let dimmed = Palette.secondaryText.opacity(0.78)

	let solve: Solve
	let number: Int
	let isDropped: Bool
	let decimals: Int
	let font: TimerFont

	var body: some View {
		VStack(alignment: .leading, spacing: 5) {
			HStack(alignment: .firstTextBaseline, spacing: Spacing.m) {
				Text(isDropped ? "(\(time))" : time)
					.numerals(17, relativeTo: .body)
					.foregroundStyle(isDropped ? Self.dimmed : solve.dnf ? Palette.danger : Palette.text)
				if solve.penalty == .plusTwo {
					Text("+2")
						.font(.system(.footnote, weight: .medium))
						.foregroundStyle(Palette.orange)
				}
				Spacer(minLength: 0)
				Text(CountText.number(number))
					.font(.system(.footnote))
					.monospacedDigit()
					.foregroundStyle(Palette.tertiaryText)
			}
			if !solve.scramble.isEmpty {
				Text(solve.scramble)
					.font(font.font(size: 12, relativeTo: .footnote))
					.foregroundStyle(isDropped ? Self.dimmed : Palette.secondaryText)
					.lineSpacing(3)
					.multilineTextAlignment(.leading)
			}
		}
		.padding(.vertical, Spacing.m)
		.frame(maxWidth: .infinity, alignment: .leading)
		.contentShape(.rect)
		.accessibilityElement(children: .ignore)
		.accessibilityLabel("Solve \(number), \(time)\(solve.penalty == .plusTwo ? ", plus two" : "")")
		.accessibilityHint(isDropped ? "Not counted in the average" : "")
	}

	private var time: String { TimeFormat.string(solve.time, decimals: decimals) }
}
