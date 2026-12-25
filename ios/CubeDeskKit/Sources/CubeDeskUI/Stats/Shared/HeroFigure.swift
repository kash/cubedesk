import SwiftUI

struct HeroFigure<Caption: View>: View {
	private static var size: CGFloat { 136 }

	let value: String
	var isWide = false
	@ViewBuilder let caption: Caption

	var body: some View {
		let layout = isWide
			? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.m))
			: AnyLayout(HStackLayout(alignment: .lastTextBaseline, spacing: 14))
		layout {
			Text(value)
				.font(Numerals.font(size: Self.size))
				.tracking(-2)
				.foregroundStyle(Palette.text)
				.contentTransition(.numericText())
				.lineLimit(1)
				.minimumScaleFactor(0.4)
				.padding(.vertical, -Self.size * 0.14)
				.padding(.leading, -Self.size * 0.035)
				.layoutPriority(1)
			VStack(alignment: .leading, spacing: 3) { caption }
				.font(.system(.subheadline, weight: .medium))
				.foregroundStyle(Palette.secondaryText)
				.lineLimit(1)
				.minimumScaleFactor(0.8)
		}
		.dynamicTypeSize(...DynamicTypeSize.xxLarge)
		.frame(maxWidth: .infinity, alignment: .leading)
	}
}
