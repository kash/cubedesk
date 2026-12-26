import SwiftUI

struct DetailRow: View {
	let label: String
	let value: String
	var action: (() -> Void)?
	@Environment(\.dynamicTypeSize) private var typeSize

	var body: some View {
		if let action {
			Button(action: action) {
				VStack(alignment: .leading, spacing: Spacing.xs) {
					labelText.font(.system(.footnote))
					HStack(spacing: Spacing.s) {
						valueText
						Spacer(minLength: 0)
						Image(systemName: "chevron.down")
							.font(.system(size: 11, weight: .medium))
							.foregroundStyle(Palette.secondaryText)
					}
				}
				.font(.system(.callout))
				.frame(maxHeight: .infinity, alignment: .leading)
				.padding(.horizontal, Spacing.m)
				.padding(.vertical, 10)
				.background(Palette.surface, in: .rect(cornerRadius: Radius.tile, style: .continuous))
			}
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
		Text(value)
			.fontWeight(.medium)
			.foregroundStyle(Palette.text)
			.lineLimit(typeSize.isAccessibilitySize ? 3 : 2)
	}
}
