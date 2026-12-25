import CubeDeskCore
import SwiftUI

struct TimerGroup: View {
	@Environment(AppModel.self) private var model

	var body: some View {
		@Bindable var settings = model.settings
		SettingsGroup("Timer") {
			InputRow()
			NavigationLink(value: SettingsRoute.holdTime) {
				SettingRow("Hold time") {
					Text(TimeFormat.string(settings.freezeTime))
						.numerals(28)
						.foregroundStyle(Palette.text)
						.accessibilityLabel(HoldTime.spoken(settings.freezeTime))
				}
			}
			.buttonStyle(PressFadeStyle())
			InspectionRows()
			SettingRow("Decimal places") {
				SegmentedControl(Array(0...3), selection: $settings.timerDecimalPoints, title: String.init)
					.frame(maxWidth: 184)
					.accessibilityElement(children: .contain)
					.accessibilityLabel("Decimal places")
			}
		}
		SettingsGroup("Solving") {
			SettingToggle("Hide the time while solving", isOn: $settings.hideTimeWhenSolving)
			SettingToggle("Go back to zero after a solve", isOn: $settings.zeroOutTimeAfterSolve)
			SettingToggle("Confetti on a new best", isOn: $settings.pbConfetti)
			SettingToggle("Ask before deleting a solve", isOn: $settings.confirmDeleteSolve)
		}
	}
}
