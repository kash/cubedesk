import CubeDeskCore
import SwiftUI

struct TimerInputRow: View {
	@Environment(AppModel.self) private var model

	var body: some View {
		@Bindable var settings = model.settings
		let picker = Picker("Timer input", selection: $settings.device.timerInput) {
			ForEach(DeviceSettings.TimerInput.allCases, id: \.self) { Text($0.title).tag($0) }
		}
		.labelsHidden()
		.fixedSize()
		let label = SettingLabel("Timer input", detail: settings.device.timerInput.explanation)
		AdaptiveRow { label } trailing: { picker }
		.tint(Palette.secondaryText)
		.sensoryFeedback(.selection, trigger: settings.device.timerInput)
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
		case .smartCube: "Starts on your first turn and stops when the cube is solved."
		case .smartTimer: "Your Bluetooth timer starts and stops the time."
		}
	}
}
