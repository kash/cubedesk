import SwiftUI

struct StatsEmpty: View {
	let message: String
	let action: String
	let onAction: () -> Void

	var body: some View {
		VStack(spacing: Spacing.xl) {
			Trace(times: Array(repeating: 1, count: 24), style: Trace.Style(dotSize: 0, headSize: 11))
				.frame(height: 24)
				.padding(.trailing, Spacing.margin)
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
