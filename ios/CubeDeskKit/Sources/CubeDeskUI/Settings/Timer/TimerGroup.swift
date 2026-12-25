import CubeDeskCore
import SwiftUI

struct TimerGroup: View {
	@Environment(AppModel.self) private var model

	var body: some View {
		@Bindable var settings = model.settings
		let devices = model.environment.smartDevices.devices.count
		SettingsGroup("Timer") {
			InputRow()
			SettingLink("Smart cubes and timers", value: devices > 0 ? CountText.number(devices) : "", route: .devices)
			InspectionRows()
			DecimalsRow()
		}
		SettingsGroup("Solving") {
			SettingToggle("Hide the time while solving", isOn: $settings.hideTimeWhenSolving)
			SettingToggle("Go back to zero after a solve", isOn: $settings.zeroOutTimeAfterSolve)
			SettingToggle("Confetti on a new best", isOn: $settings.pbConfetti)
			SettingToggle("Ask before deleting a solve", isOn: $settings.confirmDeleteSolve)
		}
	}
}
