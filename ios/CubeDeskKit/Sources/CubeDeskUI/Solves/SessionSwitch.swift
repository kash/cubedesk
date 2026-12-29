import SwiftUI

struct SessionSwitch: View {
	let current: String?
	let use: () -> Void
	@Environment(\.dynamicTypeSize) private var typeSize

	var body: some View {
		HStack(spacing: Spacing.m) {
			Text(current.map { "New solves go to \($0)" } ?? "New solves go to another session")
				.font(.system(.subheadline))
				.foregroundStyle(Palette.secondaryText)
				.lineLimit(typeSize.isAccessibilitySize ? 3 : 1)
				.frame(maxWidth: .infinity, alignment: .leading)
			Button("Switch", action: use)
				.buttonStyle(.outline)
				.fixedSize()
				.accessibilityLabel("Use this session for new solves")
		}
		.padding(.leading, Spacing.l)
		.padding(.trailing, Spacing.s)
		.padding(.vertical, Spacing.s)
		.panel()
	}
}
