import SwiftUI

struct ModuleBars: View {
	struct Bar: Identifiable, Equatable {
		let id: Int
		let value: Int
		let label: String
		let isHighlighted: Bool
		let description: String
	}

	let bars: [Bar]

	var body: some View {
		let highest = max(bars.map(\.value).max() ?? 1, 1)
		HStack(alignment: .bottom, spacing: bars.count > 10 ? 5 : 8) {
			ForEach(bars) { bar in
				VStack(spacing: 6) {
					GeometryReader { proxy in
						UnevenRoundedRectangle(topLeadingRadius: 5, bottomLeadingRadius: 2, bottomTrailingRadius: 2, topTrailingRadius: 5)
							.fill(bar.isHighlighted ? Palette.chart : Palette.chart.opacity(0.35))
							.frame(height: max(3, proxy.size.height * CGFloat(bar.value) / CGFloat(highest)))
							.frame(maxHeight: .infinity, alignment: .bottom)
					}
					Text(bar.label)
						.font(.caption2)
						.foregroundStyle(bar.isHighlighted ? Palette.text : Palette.secondaryText)
						.monospacedDigit()
						.fixedSize()
						.frame(width: 0, height: 14)
				}
				.frame(maxWidth: .infinity)
				.accessibilityElement()
				.accessibilityLabel(bar.description)
			}
		}
		.padding(.top, Spacing.s)
		.contentShape(.rect)
		.dynamicTypeSize(...DynamicTypeSize.xxLarge)
		.animation(Motion.smooth, value: bars)
	}
}
