import CubeDeskCore
import SwiftUI

struct LookGroup: View {
	@Environment(AppModel.self) private var model

	var body: some View {
		let font = TimerFont(family: model.settings.device.timerFont)
		SettingsGroup("Look") {
			LayoutRow().id(LayoutRow.scrollID)
			NavigationLink(value: SettingsRoute.timerFont) {
				SettingRow("Timer font") {
					Text(TimeFormat.string(12.3456, decimals: model.settings.timerDecimalPoints))
						.font(font.font(size: 17, weight: .medium, relativeTo: .callout))
						.foregroundStyle(Palette.secondaryText)
						.lineLimit(1)
						.accessibilityLabel(font.name)
				}
			}
			.buttonStyle(PressFadeStyle())
			TimerBackgroundRow()
		}
	}
}
