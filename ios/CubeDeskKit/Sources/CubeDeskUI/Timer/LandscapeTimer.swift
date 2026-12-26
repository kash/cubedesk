import SwiftUI

struct LandscapeTimer: View {
	let model: TimerModel
	let layout: TimerLayout

	var body: some View {
		VStack(spacing: 0) {
			TimerHeader(model: model)
				.padding(.top, Spacing.s)
			HStack(spacing: Spacing.xl) {
				TimerCenter(model: model, layout: layout)
				if model.usesKeypad {
					TimeKeypadView(model: model)
						.frame(width: layout.panelWidth)
						.padding(.bottom, Spacing.s)
				} else if !model.settings.focusMode {
					ModuleColumn(model: model, trailingInset: layout.trailingInset + Spacing.s)
						.frame(width: layout.panelWidth)
						.fadesWhileTiming(model)
						.padding(.vertical, Spacing.s)
						.transition(.drift(x: Motion.focusTravel))
				}
			}
		}
		.padding(.horizontal, Spacing.s)
		.animation(Motion.focus, value: model.settings.focusMode)
	}
}
