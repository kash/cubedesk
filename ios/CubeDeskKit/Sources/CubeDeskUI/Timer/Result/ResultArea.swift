import CubeDeskCore
import SwiftUI

struct ResultArea: View {
	let model: TimerModel
	let layout: TimerLayout

	var body: some View {
		VStack(spacing: 0) {
			TimerCaption(model: model)
				.frame(height: layout.captionHeight)
				.padding(.top, Spacing.s)
			actions
				.frame(height: hasActions ? max(layout.actionsHeight - Spacing.l, 0) : 0)
				.frame(maxWidth: 420)
				.padding(.top, hasActions ? Spacing.l : 0)
				.padding(.horizontal, Spacing.margin)
		}
		.fadesWhileTiming(model)
	}

	private var hasActions: Bool {
		layout.actionsHeight > 0 && (model.latest.deleted != nil || model.latest.solve != nil)
	}

	@ViewBuilder
	private var actions: some View {
		if layout.actionsHeight > 0 {
			ZStack {
				if model.latest.deleted != nil {
					Button("Undo", systemImage: "arrow.uturn.backward", action: model.latest.undoDelete)
						.buttonStyle(.secondary)
						.frame(maxWidth: 200)
						.transition(.opacity)
				} else if let solve = model.latest.solve {
					SolveActions(model: model, solve: solve)
						.transition(.opacity)
				}
			}
		}
	}
}
