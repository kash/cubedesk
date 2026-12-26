import SwiftUI

struct DetailRow<Value: View>: View {
	let label: String
	@ViewBuilder let value: Value
	@Environment(\.dynamicTypeSize) private var typeSize

	var body: some View {
		let stacked = typeSize.isAccessibilitySize
		let layout = stacked
			? AnyLayout(VStackLayout(alignment: .leading, spacing: 2)) : AnyLayout(HStackLayout(spacing: Spacing.xl))
		layout {
			Text(label)
				.foregroundStyle(Palette.secondaryText)
				.fixedSize()
			value
				.fontWeight(.medium)
				.foregroundStyle(Palette.text)
				.multilineTextAlignment(stacked ? .leading : .trailing)
				.frame(maxWidth: .infinity, alignment: stacked ? .leading : .trailing)
		}
		.font(.system(.callout))
		.monospacedDigit()
		.padding(.vertical, 3)
		.frame(minHeight: 50)
		.accessibilityElement(children: .combine)
	}
}
