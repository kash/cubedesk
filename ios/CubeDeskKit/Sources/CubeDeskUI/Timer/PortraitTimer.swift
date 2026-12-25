import SwiftUI

struct PortraitTimer: View {
	let model: TimerModel
	let layout: TimerLayout

	var body: some View {
		VStack(spacing: 0) {
			TimerHeader(model: model)
				.padding(.horizontal, Spacing.margin)
				.padding(.top, Spacing.s)
			TimerCenter(model: model, layout: layout)
			if model.usesKeypad {
				TimeKeypadView(model: model)
					.frame(height: layout.keypadHeight)
					.padding(.horizontal, Spacing.margin)
					.padding(.bottom, Spacing.m)
					.transition(.opacity)
			} else if !model.settings.focusMode {
				ModulePanel(model: model, contentHeight: layout.panelHeight)
					.fadesWhileTiming(model)
					.transition(.opacity)
			}
		}
		.animation(Motion.smooth, value: model.settings.focusMode)
		.animation(Motion.smooth, value: model.usesKeypad)
	}
}
