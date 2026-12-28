import SwiftUI

struct MainTabs: View {
	let timer: TimerModel
	let isVisible: Bool
	@Environment(AppModel.self) private var model
	@Environment(\.verticalSizeClass) private var verticalSizeClass
	@Environment(\.scenePhase) private var scenePhase
	@State private var statsFeed = StatsFeed()

	var body: some View {
		@Bindable var model = model
		@Bindable var account = model.account
		let isCompact = verticalSizeClass == .compact
		let height = isCompact ? TabBar.compactHeight : TabBar.regularHeight
		TabView(selection: $model.tab) {
			Tab(value: AppTab.timer) { TimerView(model: timer).modifier(TabPage(barHeight: height, hidesBarInFocus: true)) }
			Tab(value: AppTab.solves) { SolvesScreen().modifier(TabPage(barHeight: height)) }
			Tab(value: AppTab.stats) { StatsScreen(feed: statsFeed).modifier(TabPage(barHeight: height)) }
			Tab(value: AppTab.settings) { SettingsScreen().modifier(TabPage(barHeight: height)) }
		}
		.overlay(alignment: .bottom) { TabBarShade(isVisible: isVisible, barHeight: height) }
		.overlay(alignment: .bottom) { TabBarOverlay(isVisible: isVisible) }
		.overlay(alignment: isCompact ? .top : .bottom) { UndoOverlay(barHeight: height, isCompact: isCompact) }
		.dropdownHost()
		.onChange(of: scenePhase) { if scenePhase == .background { model.undo.finish() } }
		.task(id: model.library.isLoaded) {
			if !model.library.isLoaded { statsFeed.reset() }
			try? await Task.sleep(for: .milliseconds(500))
			if Task.isCancelled { return }
			await statsFeed.prepare(model.library.eventsSolved.map(\.eventType), of: model)
		}
		.sheet(item: $model.accountStep) { AccountSheet(step: $0) }
		.alert("You've been logged out", isPresented: $account.hasBeenLoggedOut) {
			Button("Log in") { model.accountStep = .logIn }
			Button("Not now", role: .cancel) {}
		} message: {
			Text("Your solves are safe. Log in again to see them.")
		}
		.background { TabsAccessibility(isHidden: !isVisible) }
		.ignoresSafeArea(.keyboard, edges: .bottom)
		.modifier(FocusMotion())
	}
}

private struct TabPage: ViewModifier {
	let barHeight: CGFloat
	var hidesBarInFocus = false
	@Environment(AppModel.self) private var model

	func body(content: Content) -> some View {
		content
			.background { BottomInset(height: hidesBarInFocus && model.settings.focusMode ? 0 : barHeight) }
			.toolbarVisibility(.hidden, for: .tabBar)
	}
}

private struct FocusMotion: ViewModifier {
	@Environment(AppModel.self) private var model

	func body(content: Content) -> some View {
		content.animation(Motion.focus, value: model.settings.focusMode)
	}
}

private struct TabBarShade: View {
	let isVisible: Bool
	let barHeight: CGFloat
	@Environment(AppModel.self) private var model

	var body: some View {
		if isVisible, model.tab != .timer {
			Color.clear
				.frame(height: barHeight + 28)
				.background {
					LinearGradient(
						stops: [
							.init(color: Palette.canvas.opacity(0), location: 0),
							.init(color: Palette.canvas.opacity(0.94), location: 0.42),
							.init(color: Palette.canvas, location: 1),
						],
						startPoint: .top, endPoint: .bottom
					)
					.ignoresSafeArea()
				}
				.allowsHitTesting(false)
				.transition(.opacity)
		}
	}
}

private struct TabBarOverlay: View {
	let isVisible: Bool
	@Environment(AppModel.self) private var model

	var body: some View {
		@Bindable var model = model
		if isVisible, !model.hidesTabBar {
			TabBar(selection: $model.tab)
				.opacity(model.fadesTabBar ? 0 : 1)
				.allowsHitTesting(!model.fadesTabBar && !model.ignoresTaps)
				.accessibilityHidden(model.fadesTabBar)
				.animation(model.fadesTabBar ? .easeOut(duration: 0.16) : Motion.smooth, value: model.fadesTabBar)
				.transition(.drift(y: Motion.focusTravel))
		}
	}
}

private struct UndoOverlay: View {
	let barHeight: CGFloat
	let isCompact: Bool
	@Environment(AppModel.self) private var model

	var body: some View {
		if model.undo.isOffered {
			UndoBar(count: 1, isCompact: isCompact, undo: model.undo.undo)
				.padding(.bottom, isCompact ? 0 : (model.hidesTabBar ? 0 : barHeight) + (model.tab == .timer ? model.undoLift : 0))
				.opacity(model.fadesTabBar ? 0 : 1)
				.allowsHitTesting(!model.fadesTabBar && !model.ignoresTaps)
		}
	}
}

private extension AppModel {
	var hidesTabBar: Bool { settings.focusMode && tab == .timer }
}
