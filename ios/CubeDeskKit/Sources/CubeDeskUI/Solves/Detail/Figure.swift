import SwiftUI

struct Figure: View {
	let label: String
	let value: String
	let font: TimerFont

	var body: some View {
		VStack(alignment: .leading, spacing: 2) {
			Text(value)
				.font(font.font(size: 22, weight: .medium, relativeTo: .title2))
				.foregroundStyle(Palette.text)
				.contentTransition(.numericText())
			Text(label)
				.font(.caption)
				.foregroundStyle(Palette.secondaryText)
		}
		.lineLimit(1)
		.minimumScaleFactor(0.6)
		.frame(maxWidth: .infinity, alignment: .leading)
		.accessibilityElement(children: .combine)
	}
}
