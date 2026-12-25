import SwiftUI

struct AppearanceSection: View {
	@Environment(AppModel.self) private var model

	var body: some View {
		SettingsSection(title: "Appearance") {
			LayoutRow().id(LayoutRow.scrollID)
			TimerBackgroundRow()
			NavigationLink(value: SettingsRoute.timerFont) {
				SettingValueRow("Timer font", value: font.name, font: font.font(size: 17, relativeTo: .body))
			}
		}
	}

	private var font: TimerFont { TimerFont(family: model.settings.device.timerFont) }
}
