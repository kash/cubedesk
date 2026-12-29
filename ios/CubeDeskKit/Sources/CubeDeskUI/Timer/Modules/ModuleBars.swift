import SwiftUI

struct ModuleBars: View {
	struct Bar: Identifiable, Equatable {
		let id: Int
		let value: Int
		let label: String
		let isHighlighted: Bool
		let description: String
	}

	private static let valueHeight: CGFloat = 16

	let bars: [Bar]
	@State private var selection: Int?

	var body: some View {
		let highest = max(bars.map(\.value).max() ?? 1, 1)
		let gap: CGFloat = bars.count > 10 ? 5 : 8
		HStack(alignment: .bottom, spacing: 0) {
			ForEach(bars) { bar in
				let isLit = selection.map { $0 == bar.id } ?? bar.isHighlighted
				VStack(spacing: 6) {
					GeometryReader { proxy in
						let room = max(proxy.size.height - Self.valueHeight, 3)
						VStack(spacing: 0) {
							Spacer(minLength: 0)
							Text("\(bar.value)")
								.font(.system(.caption2, weight: .semibold))
								.foregroundStyle(Palette.text)
								.monospacedDigit()
								.fixedSize()
								.frame(width: 0, height: Self.valueHeight)
								.opacity(selection == bar.id ? 1 : 0)
							UnevenRoundedRectangle(topLeadingRadius: 5, bottomLeadingRadius: 2, bottomTrailingRadius: 2, topTrailingRadius: 5)
								.fill(isLit ? Palette.chart : Palette.chart.opacity(0.35))
								.frame(height: max(3, room * CGFloat(bar.value) / CGFloat(highest)))
						}
						.frame(maxWidth: .infinity)
					}
					Text(bar.label)
						.font(.caption2)
						.foregroundStyle(isLit ? Palette.text : Palette.secondaryText)
						.monospacedDigit()
						.fixedSize()
						.frame(width: 0, height: 14)
				}
				.padding(.horizontal, gap / 2)
				.frame(maxWidth: .infinity)
				.contentShape(.rect)
				.onTapGesture { select(bar) }
				.accessibilityElement()
				.accessibilityLabel(bar.description)
			}
		}
		.padding(.horizontal, -gap / 2)
		.dynamicTypeSize(...DynamicTypeSize.xxLarge)
		.animation(Motion.smooth, value: bars)
		.onChange(of: bars.map(\.id)) { selection = nil }
	}

	private func select(_ bar: Bar) {
		Haptics.shared.select()
		withAnimation(Motion.fade) { selection = selection == bar.id ? nil : bar.id }
	}
}
