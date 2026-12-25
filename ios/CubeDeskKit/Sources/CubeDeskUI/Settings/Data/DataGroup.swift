import CubeDeskCore
import SwiftUI

struct DataGroup: View {
	@Environment(AppModel.self) private var model
	@State private var isResetting = false

	var body: some View {
		SettingsGroup("Data") {
			SettingLink("Import and export", route: .importExport)
			Button { isResetting = true } label: { SettingRow("Reset settings") }
				.buttonStyle(PressFadeStyle())
				.alert("Reset your settings?", isPresented: $isResetting) {
					Button("Reset settings", role: .destructive, action: reset)
					Button("Cancel", role: .cancel) {}
				} message: {
					Text("Everything under Timer, Solving and Look goes back to how it started. Your solves, sessions, events and background photo stay.")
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
