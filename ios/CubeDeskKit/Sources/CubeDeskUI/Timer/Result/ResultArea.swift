import CubeDeskCore
import SwiftUI

struct ResultArea: View {
	let model: TimerModel

	var body: some View {
		VStack(spacing: 0) {
			TimerCaption(model: model)
				.frame(minHeight: 10)
			ZStack {
				if model.showsChrome, !model.usesKeypad, let solve = model.latest.solve {
					SolveActions(model: model, solve: solve)
						.transition(.opacity)
				} else if showsStartHint {
					StartHint(grip: model.engine.grip, inspection: model.settings.inspection)
						.transition(.opacity)
				}
			}
			.frame(height: ControlHeight.compact, alignment: .top)
			.padding(.top, Spacing.xs)
		}
		.animation(model.showsChrome ? Motion.smooth : .easeOut(duration: 0.16), value: model.showsChrome)
	}

	private var showsStartHint: Bool {
		model.input == .touch && !model.usesKeypad && !model.engine.isActive
			&& model.library.isLoaded && model.library.count(SolveFilter(fromTimerOnly: false)) == 0
	}
}
