import CubeDeskCore
import SwiftUI

struct LookGroup: View {
	@Environment(AppModel.self) private var model
	@Environment(\.automaticTimerLayout) private var automaticLayout

	var body: some View {
		let font = TimerFont(family: model.settings.device.timerFont)
		SettingsGroup("Look") {
			NavigationLink(value: SettingsRoute.timerFont) {
				SettingRow("Timer font") {
					Text(TimeFormat.string(12.3456, decimals: model.settings.timerDecimalPoints))
						.font(font.font(size: 17, relativeTo: .callout))
						.foregroundStyle(Palette.secondaryText)
						.lineLimit(1)
						.accessibilityLabel(font.name)
				}
			}
			.buttonStyle(PressFadeStyle())
			if automaticLayout == nil { LayoutRow().id(LayoutRow.scrollID) }
		}
	}
}
