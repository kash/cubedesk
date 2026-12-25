import SwiftUI

struct StatsLoading: View {
	@State private var isVisible = false

	var body: some View {
		HeroFigure(value: "0.00", name: "") { EmptyView() }
			.opacity(isVisible ? 0.2 : 0)
			.animation(.easeOut(duration: 0.3).delay(0.25), value: isVisible)
			.onAppear { isVisible = true }
			.accessibilityElement(children: .ignore)
			.accessibilityLabel("Loading stats")
	}
}
