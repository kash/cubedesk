import SwiftUI

struct StatsLoading: View {
	@State private var isVisible = false

	var body: some View {
		VStack(alignment: .leading, spacing: Spacing.xl) {
			bar(width: 90, height: 14)
			bar(width: 230, height: 64)
			HStack(spacing: Spacing.l) {
				bar(width: nil, height: 48)
				bar(width: nil, height: 48)
			}
			bar(width: nil, height: 260)
		}
		.opacity(isVisible ? 1 : 0)
		.animation(.easeOut(duration: 0.3).delay(0.15), value: isVisible)
		.onAppear { isVisible = true }
		.accessibilityElement(children: .ignore)
		.accessibilityLabel("Loading stats")
	}

	private func bar(width: CGFloat?, height: CGFloat) -> some View {
		RoundedRectangle(cornerRadius: Radius.field, style: .continuous)
			.fill(Palette.surface)
			.frame(maxWidth: width ?? .infinity)
			.frame(height: height)
	}
}
