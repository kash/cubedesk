import CubeDeskCore
import SwiftUI

struct DataSection: View {
	@Environment(AppModel.self) private var model
	@State private var isResetting = false

	var body: some View {
		SettingsSection(title: "Data") {
			if !model.account.isGuest { SyncRow() }
			NavigationLink(value: SettingsRoute.importExport) { SettingLabel("Import and export") }
			if !model.account.isGuest { DownloadAgainRow() }
			Button { isResetting = true } label: { SettingLabel("Reset settings") }
				.alert("Reset your settings?", isPresented: $isResetting) {
					Button("Reset settings", role: .destructive, action: reset)
					Button("Cancel", role: .cancel) {}
				} message: {
					Text("Everything under Timer and Appearance goes back to how it started. Your solves, sessions, event types and background photo stay.")
				}
		}
	}

	private func reset() {
		withAnimation(Motion.snappy) {
			model.settings.resetToDefaults()
			let defaults = DeviceSettings()
			model.settings.update {
				$0.device.timerInput = defaults.timerInput
				$0.device.timerFont = defaults.timerFont
				$0.device.timerLayout = defaults.timerLayout
			}
		}
		Haptics.shared.succeed()
	}
}
