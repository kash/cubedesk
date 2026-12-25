import SwiftUI

struct MainTabs: View {
	@Environment(AppModel.self) private var model

	var body: some View {
		@Bindable var model = model
		TabView(selection: $model.tab) {
			Tab("Timer", systemImage: "stopwatch", value: AppTab.timer) { TimerScreen() }
			Tab("Solves", systemImage: "list.bullet", value: AppTab.solves) { SolvesScreen() }
			Tab("Sessions", systemImage: "square.stack", value: AppTab.sessions) { SessionsScreen() }
			Tab("Stats", systemImage: "chart.xyaxis.line", value: AppTab.stats) { StatsScreen() }
			Tab("Settings", systemImage: "gearshape", value: AppTab.settings) { SettingsScreen() }
				.badge(model.sync.status == .loginExpired ? Text("!") : nil)
		}
		.tint(Palette.white)
	}
}
