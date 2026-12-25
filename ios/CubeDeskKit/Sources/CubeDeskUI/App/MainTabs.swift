import SwiftUI

struct MainTabs: View {
	let isVisible: Bool
	@Environment(AppModel.self) private var model
	@Environment(\.verticalSizeClass) private var verticalSizeClass
	@Environment(\.scenePhase) private var scenePhase

	var body: some View {
		@Bindable var model = model
		let height = verticalSizeClass == .compact ? TabBar.compactHeight : TabBar.regularHeight
		TabView(selection: $model.tab) {
			Tab(value: AppTab.timer) { TimerScreen().modifier(TabPage(barHeight: isFocused ? 0 : height)) }
			Tab(value: AppTab.solves) { SolvesScreen().modifier(TabPage(barHeight: height)) }
			Tab(value: AppTab.stats) { StatsScreen().modifier(TabPage(barHeight: height)) }
			Tab(value: AppTab.settings) { SettingsScreen().modifier(TabPage(barHeight: height)) }
		}
		.overlay(alignment: .bottom) {
			if isVisible, !(isFocused && model.tab == .timer) {
				TabBar(selection: $model.tab, needsAttention: model.sync.status == .loginExpired)
					.opacity(model.fadesTabBar ? 0 : 1)
					.allowsHitTesting(!model.fadesTabBar && !model.ignoresTaps)
					.accessibilityHidden(model.fadesTabBar)
					.animation(model.fadesTabBar ? .easeOut(duration: 0.16) : Motion.smooth, value: model.fadesTabBar)
					.transition(.opacity)
			}
		}
		.overlay(alignment: .bottom) {
			if model.undo.isOffered {
				UndoBar(count: 1, undo: model.undo.undo)
					.padding(.bottom, isFocused && model.tab == .timer ? 0 : height)
					.opacity(model.fadesTabBar ? 0 : 1)
					.allowsHitTesting(!model.fadesTabBar)
			}
		}
		.onChange(of: scenePhase) { if scenePhase == .background { model.undo.finish() } }
		.background { TabsAccessibility(isHidden: !isVisible) }
		.ignoresSafeArea(.keyboard, edges: .bottom)
		.animation(Motion.smooth, value: isFocused)
	}

	private var isFocused: Bool { model.settings.focusMode }
}

private struct TabPage: ViewModifier {
	let barHeight: CGFloat

	func body(content: Content) -> some View {
		content
			.background { BottomInset(height: barHeight) }
			.toolbarVisibility(.hidden, for: .tabBar)
	}
}
