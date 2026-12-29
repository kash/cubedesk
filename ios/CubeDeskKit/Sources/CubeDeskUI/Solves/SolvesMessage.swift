import SwiftUI

struct SolvesMessage<Action: View>: View {
	let title: String
	@ViewBuilder let action: Action

	var body: some View {
		VStack(spacing: Spacing.l) {
			Text(title)
				.font(.system(.body))
				.foregroundStyle(Palette.secondaryText)
				.multilineTextAlignment(.center)
			action
		}
		.padding(Spacing.margin)
		.frame(maxWidth: .infinity, maxHeight: .infinity)
	}
}
