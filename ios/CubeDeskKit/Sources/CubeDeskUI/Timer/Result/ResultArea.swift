import CubeDeskCore
import SwiftUI

struct ResultArea: View {
	let model: TimerModel

	var body: some View {
		VStack(spacing: 0) {
			ZStack {
				if model.latest.record != nil {
					RecordBadge(model: model)
				} else {
					TimerCaption(model: model)
				}
			}
			.frame(minHeight: 28)
			ZStack {
				if model.showsChrome, !model.usesKeypad {
					if model.latest.deleted != nil {
						TimerControl(model: model, action: .undo, title: "Undo") {
							Label("Undo", systemImage: "arrow.uturn.backward")
								.font(.system(.subheadline, weight: .medium))
								.foregroundStyle(Palette.text)
								.padding(.horizontal, 13)
								.frame(minHeight: ControlHeight.small)
								.outlined()
						}
						.transition(.opacity)
					} else if let solve = model.latest.solve {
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
