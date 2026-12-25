import SwiftUI

struct DetailRow: View {
	let label: String
	let value: String
	var isNumeral = false
	var action: (() -> Void)?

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
		ViewThatFits(in: .horizontal) {
			HStack(spacing: Spacing.xl) {
				labelText.fixedSize()
				Spacer(minLength: 0)
				valueText.lineLimit(1)
			}
			HStack(spacing: Spacing.xl) {
				labelText.fixedSize()
				Spacer(minLength: 0)
				valueText.lineLimit(2).multilineTextAlignment(.trailing)
			}
			VStack(alignment: .leading, spacing: 2) {
				labelText
				valueText
			}
			.frame(maxWidth: .infinity, alignment: .leading)
		}
		.padding(.vertical, Spacing.s)
		.frame(minHeight: 54)
		.contentShape(.rect)
		.accessibilityElement(children: .combine)
	}

	private var labelText: some View {
		Text(label)
			.font(.system(.body, weight: .medium))
			.foregroundStyle(Palette.text)
	}

	private var valueText: some View {
		HStack(spacing: 7) {
			if isNumeral {
				Text(value).numerals(26, relativeTo: .title2)
			} else {
				Text(value).font(.system(.callout, weight: .medium)).foregroundStyle(Palette.secondaryText)
			}
			if action != nil {
				Image(systemName: "chevron.down")
					.font(.system(size: 11, weight: .heavy))
					.foregroundStyle(Palette.tertiaryText)
			}
		}
	}
}
