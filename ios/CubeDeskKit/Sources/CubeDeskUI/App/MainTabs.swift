import CubeDeskCore
import SwiftUI

struct MainTabs: View {
	let timer: TimerModel
	let isVisible: Bool
	@Environment(AppModel.self) private var model
	@Environment(\.automaticTimerLayout) private var automaticLayout
	@Environment(\.scenePhase) private var scenePhase
	@State private var statsFeed = StatsFeed()

	var body: some View {
		@Bindable var model = model
		@Bindable var account = model.account
		TabView(selection: $model.tab) {
			tab(.timer) {
				TimerView(model: timer)
					.toolbarVisibility(hidesTimerTabs ? .hidden : .automatic, for: .tabBar)
			}
			tab(.play) { PlayScreen(timer: timer).id(model.account.account?.id) }
			tab(.stats) { StatsScreen(feed: statsFeed) }
			tab(.trainer) { TrainerScreen(timer: timer).id(model.account.account?.id) }
			tab(.settings) { SettingsScreen() }
		}
		.modifier(SwipeGuide(timer: timer))
		.tint(Palette.chart)
		.sensoryFeedback(.selection, trigger: model.tab)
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
		.background { TabBarPresentation(isVisible: isVisible) }
		.ignoresSafeArea(.keyboard, edges: .bottom)
		.modifier(FocusMotion())
	}

	private var hidesTimerTabs: Bool {
		model.settings.focusMode || (automaticLayout != nil && !timer.showsChrome)
	}

	private func tab(_ tab: AppTab, @ViewBuilder content: () -> some View) -> some TabContent<AppTab> {
		Tab(value: tab) {
			content()
				.tint(.white)
				.modifier(UndoOverlay(tab: tab))
		} label: {
			tab.icon.accessibilityLabel(tab.title)
		}
	}
}

private struct FocusMotion: ViewModifier {
	@Environment(AppModel.self) private var model

	func body(content: Content) -> some View {
		content.animation(Motion.focus, value: model.settings.focusMode)
	}
}

private struct UndoOverlay: ViewModifier {
	let tab: AppTab
	@Environment(AppModel.self) private var model
	@Environment(\.verticalSizeClass) private var verticalSizeClass

	func body(content: Content) -> some View {
		let isCompact = verticalSizeClass == .compact
		content.overlay(alignment: isCompact ? .top : .bottom) {
			if model.undo.isOffered {
				UndoBar(count: 1, isCompact: isCompact, undo: model.undo.undo, dismiss: model.undo.finish)
					.padding(.bottom, !isCompact && tab == .timer ? model.undoLift : 0)
					.opacity(model.fadesTabBar ? 0 : 1)
					.allowsHitTesting(!model.fadesTabBar && !model.ignoresTaps)
			}
		}
	}
}
