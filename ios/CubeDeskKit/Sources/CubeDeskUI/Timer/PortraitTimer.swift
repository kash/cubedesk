import SwiftUI

struct PortraitTimer: View {
	let model: TimerModel
	let layout: TimerLayout

	var body: some View {
		VStack(spacing: 0) {
			TimerHeader(model: model)
				.frame(height: TimerLayout.headerHeight)
				.padding(.horizontal, Spacing.l)
			TimerCenter(model: model, layout: layout)
			if model.usesKeypad {
				TimeKeypadView(model: model)
					.frame(height: layout.keypadHeight)
					.padding(.horizontal, Spacing.l)
					.padding(.bottom, Spacing.m)
					.transition(.opacity)
			} else if model.settings.focusMode {
				if layout.showsDeviceAside {
					DevicePanel(model: model)
						.frame(height: TimerLayout.deviceRange.lowerBound)
						.padding(.bottom, Spacing.xl)
				}
			} else {
				ModulePager(model: model, showsDevice: layout.showsDeviceAside)
					.frame(height: layout.modulesHeight)
					.padding(.bottom, Spacing.s)
					.transition(.opacity)
			}
		}
		.animation(Motion.smooth, value: model.settings.focusMode)
		.animation(Motion.smooth, value: model.usesKeypad)
	}
}
