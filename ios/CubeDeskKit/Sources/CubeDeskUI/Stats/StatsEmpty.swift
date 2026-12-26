import SwiftUI

struct StatsEmpty: View {
	let message: String
	let action: String
	let onAction: () -> Void

	var body: some View {
		VStack(spacing: Spacing.xl) {
			Text(message)
				.font(.system(.body, weight: .medium))
				.foregroundStyle(Palette.secondaryText)
				.multilineTextAlignment(.center)
				.padding(.horizontal, Spacing.xxl)
			Button(action, action: onAction)
				.buttonStyle(.secondary)
				.fixedSize()
		}
		.frame(maxWidth: .infinity, maxHeight: .infinity)
	}
}
