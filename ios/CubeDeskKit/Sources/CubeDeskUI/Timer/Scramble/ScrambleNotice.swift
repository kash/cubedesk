import SwiftUI

struct ScrambleNotice: View {
	let title: String
	let symbol: String

	var body: some View {
		HStack(spacing: 6) {
			Image(systemName: symbol)
				.font(.system(size: 11, weight: .bold))
				.foregroundStyle(Palette.green)
			Text(title)
				.font(.system(.footnote, weight: .medium))
				.foregroundStyle(Palette.text)
				.lineLimit(1)
				.minimumScaleFactor(0.75)
		}
		.padding(.horizontal, Spacing.m)
		.frame(height: 30)
		.background(Palette.sheet, in: .capsule)
		.overlay { Capsule().strokeBorder(Palette.border, lineWidth: 1) }
	}
}
