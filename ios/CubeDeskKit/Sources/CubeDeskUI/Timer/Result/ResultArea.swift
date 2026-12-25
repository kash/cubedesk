import CubeDeskCore
import SwiftUI

struct ResultArea: View {
	let model: TimerModel
	let showsRecord: Bool

	var body: some View {
		VStack(spacing: 0) {
			ZStack {
				if showsRecord, model.latest.record != nil {
					RecordBadge(model: model)
				} else {
					TimerCaption(model: model)
				}
			}
			.frame(minHeight: 28)
			ZStack {
				if model.showsChrome, !model.usesKeypad {
					if model.latest.deleted != nil {
						Button("Undo", systemImage: "arrow.uturn.backward", action: model.latest.undoDelete)
							.buttonStyle(.outline)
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
