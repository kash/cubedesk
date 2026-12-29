import CubeDeskCore
import SwiftUI

struct LayoutRow: View {
	static let scrollID = "layout"

	@Environment(AppModel.self) private var model
	@Environment(\.verticalSizeClass) private var heightClass

	var body: some View {
		@Bindable var settings = model.settings
		let layout = settings.device.timerLayout
		let isLandscape = layout == .landscape || (layout == .auto && heightClass == .compact)
		VStack(spacing: Spacing.l) {
			SettingLabel("Layout").frame(maxWidth: .infinity, alignment: .leading)
			PhoneIllustration(
				isLandscape: isLandscape,
				time: TimeFormat.string(12.3456, decimals: settings.timerDecimalPoints),
				font: TimerFont(family: settings.device.timerFont)
			)
			.animation(Motion.smooth, value: isLandscape)
			Picker("Layout", selection: $settings.device.timerLayout) {
				ForEach(DeviceSettings.TimerLayout.allCases, id: \.self) { option in
					Text(option.title).tag(option)
				}
			}
			.pickerStyle(.segmented)
			.sensoryFeedback(.selection, trigger: layout)
		}
		.settingRow()
	}
}

extension DeviceSettings.TimerLayout {
	var title: String {
		switch self {
		case .auto: "Auto"
		case .portrait: "Portrait"
		case .landscape: "Landscape"
		}
	}
}
