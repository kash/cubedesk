import SwiftUI

struct TabBar: View {
	static let regularHeight: CGFloat = 60
	static let compactHeight: CGFloat = 50

	@Binding var selection: AppTab
	@Environment(\.verticalSizeClass) private var verticalSizeClass
	@Environment(\.accessibilityReduceTransparency) private var reduceTransparency
	@Namespace private var namespace

	var body: some View {
		let isCompact = verticalSizeClass == .compact
		HStack(spacing: 0) {
			ForEach(AppTab.allCases, id: \.self) { tab in
				Button { select(tab) } label: { item(tab, isCompact: isCompact) }
					.buttonStyle(PressFadeStyle())
					.accessibilityShowsLargeContentViewer {
						Label { Text(tab.title) } icon: { tab.icon }
					}
					.accessibilityRepresentation {
						Button(tab.title) { select(tab) }
							.accessibilityAddTraits(tab == selection ? .isSelected : [])
					}
			}
		}
		.padding(4)
		.animation(Motion.snappy, value: selection)
		.modifier(TabBarSurface(isSolid: reduceTransparency))
		.frame(height: isCompact ? Self.compactHeight : Self.regularHeight, alignment: .top)
		.accessibilityElement(children: .contain)
		.accessibilityAddTraits(.isTabBar)
	}

	private func item(_ tab: AppTab, isCompact: Bool) -> some View {
		let isSelected = tab == selection
		return tab.icon
			.resizable()
			.frame(width: 21, height: 21)
			.foregroundStyle(isSelected ? Palette.text : Palette.white.opacity(0.48))
			.frame(width: isCompact ? 60 : 62, height: isCompact ? 38 : 44)
			.background {
				if isSelected {
					Capsule()
						.fill(Palette.white.opacity(0.12))
						.matchedGeometryEffect(id: "selection", in: namespace)
				}
			}
			.contentShape(.rect)
	}

	private func select(_ tab: AppTab) {
		guard tab != selection else { return }
		Haptics.shared.select()
		selection = tab
	}
}

private struct TabBarSurface: ViewModifier {
	let isSolid: Bool

	func body(content: Content) -> some View {
		if isSolid {
			content
				.background(Palette.card, in: .capsule)
				.overlay { Capsule().strokeBorder(Palette.line, lineWidth: 1) }
		} else if #available(iOS 26, *) {
			content.glassEffect(.regular, in: .capsule)
		} else {
			content
				.background {
					ZStack {
						Capsule().fill(.ultraThinMaterial).environment(\.colorScheme, .dark)
						Capsule().fill(Color.black.opacity(0.6))
					}
				}
				.overlay { Capsule().strokeBorder(Palette.line, lineWidth: 1) }
		}
	}
}

private extension AppTab {
	var title: String {
		switch self {
		case .timer: "Timer"
		case .solves: "Solves"
		case .stats: "Stats"
		case .settings: "Settings"
		}
	}

	@MainActor var icon: Image {
		switch self {
		case .timer: TabIcon.timer
		case .solves: TabIcon.solves
		case .stats: TabIcon.stats
		case .settings: TabIcon.settings
		}
	}
}
