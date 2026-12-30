import SwiftUI

struct BottomTabs: View {
	static let height: CGFloat = 48
	static let highlight = Color(TabLensBar.pill)
	static let inactive = Color(TabLensBar.inactive)

	@Binding var selection: AppTab
	@Environment(\.accessibilityReduceMotion) private var reduceMotion
	@Environment(\.accessibilityReduceTransparency) private var reduceTransparency

	var body: some View {
		TabLens(selection: $selection, animates: !reduceMotion, usesGlass: !reduceTransparency)
			.frame(height: Self.height)
			.frame(maxWidth: 380)
			.padding(.horizontal, Spacing.margin)
			.frame(maxWidth: .infinity)
			.background { backdrop.allowsHitTesting(false) }
	}

	@ViewBuilder private var backdrop: some View {
		if reduceTransparency {
			Palette.canvas.ignoresSafeArea(edges: .bottom)
		} else {
			Rectangle()
				.fill(.ultraThinMaterial)
				.brightness(-0.12)
				.overlay(.black.opacity(0.25))
				.mask {
					LinearGradient(stops: [
						.init(color: .clear, location: 0),
						.init(color: .black.opacity(0.45), location: 0.16),
						.init(color: .black, location: 0.3)
					], startPoint: .top, endPoint: .bottom)
				}
				.padding(.top, selection == .trainer || selection == .play ? -Spacing.s : -Spacing.xl)
				.ignoresSafeArea(edges: [.horizontal, .bottom])
		}
	}
}

private struct TabLens: UIViewRepresentable {
	@Binding var selection: AppTab
	let animates: Bool
	let usesGlass: Bool

	private static let tabs = AppTab.allCases

	func makeUIView(context: Context) -> TabLensBar {
		TabLensBar(
			items: Self.tabs.map { TabLensItem(title: $0.title, outline: TabIcon[$0].outline, filled: TabIcon[$0].filled) },
			selectedIndex: Self.tabs.firstIndex(of: selection) ?? 0
		)
	}

	func updateUIView(_ bar: TabLensBar, context: Context) {
		bar.animates = animates
		bar.usesGlass = usesGlass
		bar.onSelect = { [selection = $selection] in selection.wrappedValue = Self.tabs[$0] }
		bar.setSelectedIndex(Self.tabs.firstIndex(of: selection) ?? 0)
	}
}
