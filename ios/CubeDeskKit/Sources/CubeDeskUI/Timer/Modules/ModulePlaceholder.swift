import SwiftUI

struct ModulePlaceholder: View {
	let model: TimerModel
	let text: String

	var body: some View {
		ZStack {
			if model.library.isLoaded {
				Text(text)
					.font(.system(.subheadline))
					.foregroundStyle(Palette.secondaryText)
					.multilineTextAlignment(.center)
					.padding(.horizontal, Spacing.xl)
			} else {
				ProgressView()
			}
		}
		.frame(maxWidth: .infinity, maxHeight: .infinity)
	}
}
