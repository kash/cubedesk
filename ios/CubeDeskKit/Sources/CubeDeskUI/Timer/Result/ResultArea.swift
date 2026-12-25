import CubeDeskCore
import SwiftUI

struct ResultArea: View {
	let model: TimerModel
	var isWide = false

	var body: some View {
		let layout = isWide ? AnyLayout(HStackLayout(spacing: Spacing.l)) : AnyLayout(VStackLayout(spacing: Spacing.xs))
		layout {
			TimerCaption(model: model)
				.frame(height: 28)
			actions
				.frame(height: isWide && !hasActions ? 0 : ControlHeight.compact)
		}
		.frame(maxHeight: .infinity, alignment: .top)
		.animation(model.showsChrome ? Motion.smooth : .easeOut(duration: 0.16), value: model.showsChrome)
	}

	@ViewBuilder
	private var actions: some View {
		if showsCancel {
			Button("Cancel") { model.engine.cancel() }
				.buttonStyle(.quiet)
				.transition(.opacity)
		} else if model.showsChrome {
			if model.latest.deleted != nil {
				Button("Undo", systemImage: "arrow.uturn.backward", action: model.latest.undoDelete)
					.buttonStyle(ResultButtonStyle(tint: Palette.text))
					.transition(.opacity)
			} else if let solve = model.latest.solve, model.usesKeypad {
				EnteredSolve(model: model, solve: solve)
					.transition(.opacity)
			} else if let solve = model.latest.solve {
				SolveActions(model: model, solve: solve)
					.transition(.opacity)
			}
		}
	}

	private var hasActions: Bool {
		showsCancel || model.latest.deleted != nil || model.latest.solve != nil
	}

	private var showsCancel: Bool {
		model.engine.isInspecting || (model.engine.isSolving && model.input != .touch)
	}
}
