import SwiftUI

struct InlineFigures: View {
	let figures: [(value: String, name: String)]

	var body: some View {
		ViewThatFits(in: .horizontal) {
			HStack(alignment: .firstTextBaseline, spacing: Spacing.l) { items }
			HStack(alignment: .firstTextBaseline, spacing: 10) { items }
			VStack(alignment: .leading, spacing: Spacing.xs) { items }
		}
	}

	private var items: some View {
		ForEach(figures, id: \.name) { figure in
			HStack(alignment: .firstTextBaseline, spacing: 5) {
				Text(figure.value)
					.font(.system(.body, weight: .semibold))
					.monospacedDigit()
					.foregroundStyle(Palette.text)
					.contentTransition(.numericText())
				Text(figure.name)
					.font(.system(.subheadline))
					.foregroundStyle(Palette.secondaryText)
			}
			.lineLimit(1)
			.accessibilityElement(children: .combine)
		}
	}
}
