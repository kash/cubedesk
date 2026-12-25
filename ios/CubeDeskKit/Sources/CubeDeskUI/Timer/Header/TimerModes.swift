import CubeDeskCore
import SwiftUI

struct TimerModes: View {
	let model: TimerModel

	var body: some View {
		HStack(spacing: Spacing.m) {
			if model.settings.inspection { mode("eye", "Inspection is on") }
			if model.usesKeypad { mode("keyboard", "Manual entry is on") }
			if model.input == .smartCube { mode("cube", "Smart cube is on") }
			if model.input == .smartTimer { mode("timer", "Smart timer is on") }
		}
		.padding(.trailing, Spacing.xs)
		.animation(Motion.fade, value: model.settings.inspection)
		.animation(Motion.fade, value: model.usesKeypad)
		.animation(Motion.fade, value: model.input)
	}

	private func mode(_ symbol: String, _ label: String) -> some View {
		Image(systemName: symbol)
			.font(.system(size: 14, weight: .medium))
			.foregroundStyle(Palette.text.opacity(0.4))
			.frame(width: 18, height: ControlHeight.small)
			.accessibilityLabel(label)
			.transition(.opacity)
	}
}
