import SwiftUI

struct TimerSection: View {
	@Environment(AppModel.self) private var model

	var body: some View {
		@Bindable var settings = model.settings
		SettingsSection(title: "Timer") {
			DecimalPointsRow()
			TimerInputRow()
			NavigationLink(value: SettingsRoute.freezeTime) {
				SettingValueRow("Freeze time", value: FreezeTime.text(settings.freezeTime))
			}
			NavigationLink(value: SettingsRoute.eventTypes) {
				SettingValueRow("Event types", value: eventTypesText)
			}
		}
		InspectionSection()
		SettingsSection {
			SettingToggle("Hide time when solving", isOn: $settings.hideTimeWhenSolving)
			SettingToggle(
				"Zero out time after solve", detail: "Go back to zero instead of showing your last time.",
				isOn: $settings.zeroOutTimeAfterSolve
			)
			SettingToggle(
				"Confirm delete solves", detail: "Ask before a solve is deleted.", isOn: $settings.confirmDeleteSolve
			)
			SettingToggle("Personal best confetti", isOn: $settings.pbConfetti)
		}
	}

	private var eventTypesText: String {
		let count = model.settings.customEventTypes.count
		return count == 0 ? "" : "\(count) custom"
	}
}
