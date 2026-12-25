import SwiftUI

struct DetailSection<Content: View, Accessory: View>: View {
	let title: String
	@ViewBuilder let accessory: Accessory
	@ViewBuilder let content: Content

	var body: some View {
		VStack(alignment: .leading, spacing: Spacing.s) {
			HStack {
				Text(title)
					.font(.headline)
					.foregroundStyle(Palette.text)
					.accessibilityAddTraits(.isHeader)
				Spacer()
				accessory
			}
			.frame(minHeight: ControlHeight.compact)
			content
		}
		.frame(maxWidth: .infinity, alignment: .leading)
	}
}

extension DetailSection where Accessory == EmptyView {
	init(_ title: String, @ViewBuilder content: () -> Content) {
		self.init(title: title, accessory: { EmptyView() }, content: content)
	}
}

struct DetailRow: View {
	let label: String
	let value: String
	var action: (() -> Void)?

	var body: some View {
		if let action {
			Button(action: action) { row }
				.buttonStyle(.plain)
				.accessibilityHint("Changes the \(label.lowercased())")
		} else {
			row
		}
	}

	private var row: some View {
		ViewThatFits(in: .horizontal) {
			HStack(spacing: Spacing.m) {
				labelText
				Spacer(minLength: Spacing.m)
				valueText.lineLimit(1)
			}
			VStack(alignment: .leading, spacing: 2) {
				labelText
				valueText
			}
			.frame(maxWidth: .infinity, alignment: .leading)
			.padding(.vertical, Spacing.xs)
		}
		.font(.body)
		.frame(minHeight: ControlHeight.compact)
		.contentShape(.rect)
		.accessibilityElement(children: .combine)
	}

	private var labelText: some View {
		Text(label).foregroundStyle(Palette.secondaryText)
	}

	private var valueText: some View {
		HStack(spacing: 6) {
			Text(value).foregroundStyle(Palette.text)
			if action != nil {
				Image(systemName: "chevron.up.chevron.down")
					.font(.caption2.weight(.semibold))
					.foregroundStyle(Palette.tertiaryText)
			}
		}
	}
}
