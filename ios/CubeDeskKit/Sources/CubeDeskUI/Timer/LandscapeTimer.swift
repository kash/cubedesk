import SwiftUI

struct LandscapeTimer: View {
	let model: TimerModel
	let layout: TimerLayout

	var body: some View {
		let margin = layout.isExpanded ? Spacing.margin : Spacing.s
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
					Group {
						if layout.isExpanded {
							ModuleBox(model: model, showsPicker: true)
						} else {
							ModuleColumn(model: model, trailingInset: layout.trailingInset + margin)
						}
					}
					.frame(width: layout.panelWidth)
					.fadesWhileTiming(model)
					.padding(.top, Spacing.s)
					.padding(.bottom, margin)
					.transition(.drift(x: Motion.focusTravel))
				}
			}
		}
		.padding(.horizontal, margin)
		.animation(Motion.focus, value: model.settings.focusMode)
	}
}
