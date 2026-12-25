import SwiftUI

struct TabBar: View {
	static let regularHeight: CGFloat = 62
	static let compactHeight: CGFloat = 52

	@Binding var selection: AppTab
	let needsAttention: Bool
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
							.accessibilityValue(tab == .settings && needsAttention ? "Needs attention" : "")
							.accessibilityAddTraits(tab == selection ? .isSelected : [])
					}
			}
		}
		.padding(4)
		.background { surface }
		.frame(maxWidth: 420)
		.padding(.horizontal, Spacing.margin)
		.frame(height: isCompact ? Self.compactHeight : Self.regularHeight, alignment: .top)
		.dynamicTypeSize(.large)
		.accessibilityElement(children: .contain)
		.accessibilityAddTraits(.isTabBar)
	}

	private func item(_ tab: AppTab, isCompact: Bool) -> some View {
		let isSelected = tab == selection
		let layout = isCompact ? AnyLayout(HStackLayout(spacing: 7)) : AnyLayout(VStackLayout(spacing: 3))
		return layout {
			tab.icon
				.overlay(alignment: .topTrailing) {
					if tab == .settings, needsAttention {
						Circle().fill(Palette.orange).frame(width: 7, height: 7).offset(x: 4, y: -1)
					}
				}
			Text(tab.title).font(.system(size: isCompact ? 12 : 10, weight: .medium))
		}
		.foregroundStyle(isSelected ? Palette.text : Palette.white.opacity(0.5))
		.frame(maxWidth: .infinity, maxHeight: .infinity)
		.background {
			if isSelected {
				RoundedRectangle(cornerRadius: 14, style: .continuous)
					.fill(Palette.raised)
					.matchedGeometryEffect(id: "selection", in: namespace)
			}
		}
		.contentShape(.rect)
	}

	@ViewBuilder
	private var surface: some View {
		let shape = RoundedRectangle(cornerRadius: 18, style: .continuous)
		ZStack {
			if reduceTransparency {
				shape.fill(Palette.card)
			} else {
				shape.fill(.ultraThinMaterial).environment(\.colorScheme, .dark)
				shape.fill(Color.black.opacity(0.72))
			}
			shape.strokeBorder(Palette.line, lineWidth: 1)
		}
	}

	private func select(_ tab: AppTab) {
		guard tab != selection else { return }
		Haptics.shared.select()
		withAnimation(Motion.snappy) { selection = tab }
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
