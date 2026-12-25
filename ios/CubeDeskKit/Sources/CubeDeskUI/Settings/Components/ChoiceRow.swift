import SwiftUI

struct ChoiceRow: View {
	let title: String
	var font = Font.body
	var value: String?
	let isSelected: Bool
	let select: () -> Void
	@Environment(\.dynamicTypeSize) private var dynamicTypeSize

	var body: some View {
		Button(action: select) {
			HStack(spacing: Spacing.m) {
				Text(title).font(font).foregroundStyle(Palette.text)
				Spacer()
				if let value, !dynamicTypeSize.isAccessibilitySize {
					Text(value).font(font).foregroundStyle(Palette.secondaryText)
				}
				Image(systemName: "checkmark")
					.font(.body.weight(.semibold))
					.foregroundStyle(Palette.text)
					.opacity(isSelected ? 1 : 0)
					.accessibilityHidden(true)
			}
			.lineLimit(1)
			.minimumScaleFactor(0.6)
			.contentShape(.rect)
		}
		.accessibilityAddTraits(isSelected ? .isSelected : [])
	}
}
