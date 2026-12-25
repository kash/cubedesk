import SwiftUI

struct RowMenu<Actions: View>: View {
	let title: String
	@ViewBuilder let actions: Actions

	var body: some View {
		Menu { actions } label: {
			Image(systemName: "ellipsis")
				.font(.system(size: 17, weight: .semibold))
				.foregroundStyle(Palette.secondaryText)
				.frame(width: ControlHeight.compact, height: ControlHeight.compact)
				.contentShape(.rect)
		}
		.buttonStyle(PressFadeStyle())
		.padding(.trailing, -Spacing.m)
		.accessibilityLabel(title)
	}
}
