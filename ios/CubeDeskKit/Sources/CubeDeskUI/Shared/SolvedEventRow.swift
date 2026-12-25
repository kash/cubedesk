import CubeDeskCore
import SwiftUI

struct SolvedEventRow: View {
	static let outset: CGFloat = 14

	let event: EventType
	let solves: Int
	let best: Double?
	let decimals: Int
	let isSelected: Bool

	var body: some View {
		HStack(spacing: Spacing.l) {
			EventIcon(event: event, size: 42, isLit: isSelected)
			VStack(alignment: .leading, spacing: 1) {
				Text(event.name)
					.font(.system(.body, weight: .semibold))
					.foregroundStyle(Palette.text)
				Text(CountText.solves(solves))
					.font(.footnote)
					.foregroundStyle(Palette.secondaryText)
			}
			Spacer(minLength: 0)
			if let best {
				VStack(alignment: .trailing, spacing: -1) {
					Text(TimeFormat.string(best, decimals: decimals))
						.numerals(30)
						.foregroundStyle(Palette.text)
					Text("best")
						.font(.footnote)
						.foregroundStyle(Palette.secondaryText)
				}
				.layoutPriority(1)
				.transition(.opacity)
			}
		}
		.lineLimit(1)
		.minimumScaleFactor(0.7)
		.padding(.horizontal, Self.outset)
		.padding(.vertical, Spacing.s)
		.frame(minHeight: 68)
		.background { if isSelected { Color.clear.panel(radius: Radius.tile) } }
		.contentShape(.rect)
		.accessibilityElement(children: .combine)
		.accessibilityAddTraits(isSelected ? .isSelected : [])
	}
}
