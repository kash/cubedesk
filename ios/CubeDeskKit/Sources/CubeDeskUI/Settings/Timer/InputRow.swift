import CubeDeskCore
import SwiftUI

struct InputRow: View {
	@Environment(AppModel.self) private var model

	var body: some View {
		@Bindable var settings = model.settings
		VStack(alignment: .leading, spacing: Spacing.m) {
			SettingLabel("Input", detail: settings.device.timerInput.explanation)
				.animation(Motion.fade, value: settings.device.timerInput)
			SegmentedControl(DeviceSettings.TimerInput.allCases, selection: $settings.device.timerInput, title: \.title)
				.accessibilityElement(children: .contain)
				.accessibilityLabel("Input")
		}
		.settingRow()
	}
}

extension DeviceSettings.TimerInput {
	fileprivate var title: String {
		switch self {
		case .touch: "Touch"
		case .smartCube: "Smart cube"
		case .smartTimer: "Smart timer"
		}
	}

	fileprivate var explanation: String {
		switch self {
		case .touch: "Hold the screen, let go to start, tap to stop."
		case .smartCube: "Your first turn starts the time. Solving the cube stops it."
		case .smartTimer: "Your Bluetooth timer starts and stops the time."
		}
	}
}
