import SwiftUI

struct InspectionSection: View {
	@Environment(AppModel.self) private var model

	var body: some View {
		@Bindable var settings = model.settings
		SettingsSection {
			SettingToggle(
				"Inspection", detail: "Time to look at the scramble before you start, like in competitions.",
				isOn: $settings.inspection.animation(Motion.snappy)
			)
			if settings.inspection {
				Stepper(value: $settings.inspectionDelay, in: 1...max(60, settings.inspectionDelay)) {
					SettingValueRow("Inspection time", value: "\(settings.inspectionDelay)s")
				}
				.sensoryFeedback(.selection, trigger: settings.inspectionDelay)
				SettingToggle("Play sound", detail: "Hear a call at 8 and 12 seconds.", isOn: $settings.playInspectionSound)
				SettingToggle(
					"Auto start",
					detail: "Starts the timer 2 seconds after inspection runs out. That solve counts as a DNF.",
					isOn: $settings.inspectionAutoStart
				)
			}
		}
	}
}
