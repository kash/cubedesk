import CubeDeskCore
import SwiftUI

struct ResultArea: View {
	let model: TimerModel

	var body: some View {
		VStack(spacing: 0) {
			TimerCaption(model: model)
				.frame(minHeight: 28)
			ZStack {
				if model.showsChrome, !model.usesKeypad {
					if let solve = model.latest.solve {
						SolveActions(model: model, solve: solve)
							.transition(.opacity)
					}
				}
			}
			.frame(height: ControlHeight.compact)
			.padding(.top, Spacing.xs)
		}
		.animation(model.showsChrome ? Motion.smooth : .easeOut(duration: 0.16), value: model.showsChrome)
	}
}
