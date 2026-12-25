import SwiftUI

struct BigNumber: View {
	let label: String
	let value: String
	var detail: String?
	var size: CGFloat = 28
	@Environment(\.timerFont) private var timerFont

	var body: some View {
		VStack(alignment: .leading, spacing: 2) {
			Text(label)
				.font(.subheadline)
				.foregroundStyle(Palette.secondaryText)
			Text(value)
				.font(timerFont.font(size: size, weight: .medium, relativeTo: size > 40 ? .largeTitle : .title))
				.foregroundStyle(Palette.text)
				.contentTransition(.numericText())
			if let detail {
				Text(detail)
					.font(.footnote)
					.foregroundStyle(Palette.tertiaryText)
					.contentTransition(.numericText())
			}
		}
		.lineLimit(1)
		.minimumScaleFactor(0.4)
		.frame(maxWidth: .infinity, alignment: .leading)
		.accessibilityElement(children: .combine)
	}
}
