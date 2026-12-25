import CubeDeskCore
import SwiftUI

struct EventsAndDevicesGroup: View {
	@Environment(AppModel.self) private var model

	var body: some View {
		SettingsGroup("Events and devices") {
			link("Your own events", count: model.settings.customEventTypes.count, route: .eventTypes)
			link("Smart cubes and timers", count: model.environment.smartDevices.devices.count, route: .devices)
		}
	}

	private func link(_ title: String, count: Int, route: SettingsRoute) -> some View {
		NavigationLink(value: route) {
			SettingRow(title) {
				if count > 0 { Text(CountText.number(count)).numerals(28).foregroundStyle(Palette.text) }
			}
		}
		.buttonStyle(PressFadeStyle())
	}
}
