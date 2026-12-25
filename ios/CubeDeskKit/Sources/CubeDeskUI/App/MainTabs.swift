import SwiftUI

struct MainTabs: View {
	@Environment(AppModel.self) private var model

	var body: some View {
		@Bindable var model = model
		TabView(selection: $model.tab) {
			Tab(value: AppTab.timer) { TimerScreen() } label: { Label { Text("Timer") } icon: { TabIcon.timer } }
			Tab(value: AppTab.solves) { SolvesScreen() } label: { Label { Text("Solves") } icon: { TabIcon.solves } }
			Tab(value: AppTab.stats) { StatsScreen() } label: { Label { Text("Stats") } icon: { TabIcon.stats } }
			Tab(value: AppTab.settings) { SettingsScreen() } label: { Label { Text("Settings") } icon: { TabIcon.settings } }
				.badge(model.sync.status == .loginExpired ? Text("!") : nil)
		}
		.tint(Palette.white)
	}
}
