import SwiftUI

struct InspectionRows: View {
	@Environment(AppModel.self) private var model

	var body: some View {
		@Bindable var settings = model.settings
		SettingToggle(
			"Inspection", detail: "\(settings.inspectionDelay) seconds to look before each solve",
			isOn: $settings.inspection.animation(Motion.snappy)
		)
		if settings.inspection {
			SettingRow("Inspection seconds") {
				NumberStepper(
					title: "Inspection seconds", value: $settings.inspectionDelay, range: 1...max(60, settings.inspectionDelay)
				)
			}
			.transition(.opacity)
			SettingToggle("Call out 8 and 12 seconds", isOn: $settings.playInspectionSound)
				.transition(.opacity)
			SettingToggle(
				"Start when time runs out", detail: "The timer starts 2 seconds late and the solve counts as a DNF.",
				isOn: $settings.inspectionAutoStart
			)
			.transition(.opacity)
		}
	}
}
