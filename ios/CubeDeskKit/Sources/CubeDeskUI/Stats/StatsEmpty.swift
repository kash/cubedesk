import SwiftUI

struct StatsEmpty: View {
	let onStart: () -> Void

	var body: some View {
		VStack(spacing: Spacing.xl) {
			Text("Your stats start with your first solve.")
				.font(.title3)
				.foregroundStyle(Palette.secondaryText)
				.multilineTextAlignment(.center)
			Button("Go to the timer", action: onStart)
				.buttonStyle(.secondary)
				.fixedSize()
		}
		.padding(Spacing.xl)
	}
}
