import SwiftUI

struct HeroFigure<Caption: View>: View {
	let value: String
	let name: String
	@ViewBuilder let caption: Caption

	var body: some View {
		VStack(alignment: .leading, spacing: 2) {
			HeroNumeral(value)
				.lineLimit(1)
				.minimumScaleFactor(0.6)
				.padding(.leading, -2)
				.accessibilityLabel("\(name), \(value)")
			HStack(spacing: Spacing.m) { caption }
				.font(.system(.subheadline))
				.foregroundStyle(Palette.secondaryText)
				.lineLimit(1)
				.minimumScaleFactor(0.8)
		}
		.dynamicTypeSize(...DynamicTypeSize.accessibility2)
		.frame(maxWidth: .infinity, alignment: .leading)
	}
}
