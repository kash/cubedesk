import SwiftUI

struct InspectionOptions: View {
	@Environment(AppModel.self) private var model

	var body: some View {
		@Bindable var settings = model.settings
		ScrollView {
			SettingsGroup("Inspection") {
				SettingRow("Inspection seconds") {
					NumberStepper(
						title: "Inspection seconds", value: $settings.inspectionDelay, range: 1...max(60, settings.inspectionDelay)
					)
				}
				SettingToggle("Call out 8 and 12 seconds", isOn: $settings.playInspectionSound)
				SettingToggle(
					"Start when time runs out", detail: "Starts the timer 2 seconds later. That solve counts as a DNF.",
					isOn: $settings.inspectionAutoStart
				)
			}
			.padding(Spacing.sheetMargin)
		}
		.presentationDetents([.height(290), .large])
		.presentationDragIndicator(.visible)
		.presentationBackground(Palette.sheet)
	}
}
