import SwiftUI

struct DetailRow: View {
	let label: String
	let value: String
	var action: (() -> Void)?
	@Environment(\.dynamicTypeSize) private var typeSize

	var body: some View {
		if let action {
			Button(action: action) { row }
				.buttonStyle(PressFadeStyle())
				.accessibilityHint("Changes the \(label.lowercased())")
		} else {
			row
		}
	}

	private var row: some View {
		let isStacked = typeSize.isAccessibilitySize
		let layout = isStacked
			? AnyLayout(VStackLayout(alignment: .leading, spacing: 2)) : AnyLayout(HStackLayout(spacing: Spacing.xl))
		return layout {
			labelText.fixedSize()
			valueText
				.multilineTextAlignment(isStacked ? .leading : .trailing)
				.frame(maxWidth: .infinity, alignment: isStacked ? .leading : .trailing)
		}
		.font(.system(.callout))
		.monospacedDigit()
		.padding(.vertical, Spacing.s)
		.frame(minHeight: 50)
		.contentShape(.rect)
		.accessibilityElement(children: .combine)
	}

	private var labelText: some View {
		Text(label).foregroundStyle(Palette.secondaryText)
	}

	private var valueText: some View {
		HStack(spacing: 7) {
			Text(value)
				.fontWeight(.medium)
				.foregroundStyle(Palette.text)
				.lineLimit(typeSize.isAccessibilitySize ? 3 : 2)
			if action != nil {
				Image(systemName: "chevron.down")
					.font(.system(size: 11, weight: .medium))
					.foregroundStyle(Palette.secondaryText)
			}
		}
	}
}
