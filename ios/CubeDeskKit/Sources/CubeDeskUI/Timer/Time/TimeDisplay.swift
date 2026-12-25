import CubeDeskCore
import SwiftUI

struct TimeDisplay: View {
	let model: TimerModel
	let maximumSize: CGFloat
	var renderScale: CGFloat = 1

	var body: some View {
		TimeStrip(
			content: content, font: model.font, color: color, maximumSize: maximumSize, renderScale: renderScale
		)
		.accessibilityElement()
		.accessibilityLabel(label)
		.accessibilityAddTraits(.updatesFrequently)
		.accessibilityAction { activate() }
		.accessibilityIdentifier("time")
	}

	private var content: TimeStrip.Content {
		if case .solving(let start) = model.engine.phase {
			return model.settings.hideTimeWhenSolving
				? .text("solve") : .running(since: start.instant, decimals: model.decimals)
		}
		return .text(text)
	}

	private var text: String {
		if model.usesKeypad { return model.keypad.preview(decimals: model.decimals) }
		let isAboutToStart = model.floodGrip == .ready
		let time = model.settings.zeroOutTimeAfterSolve || isAboutToStart ? 0 : model.latest.solve?.time ?? 0
		return TimeFormat.string(time, decimals: model.decimals)
	}

	private var color: Color {
		if model.floodGrip == .ready || model.latest.celebration != nil { return Palette.onAccent }
		if model.usesKeypad { return keypadColor }
		return !model.engine.isSolving && model.latest.solve?.dnf == true ? Palette.danger : Palette.text
	}

	private var keypadColor: Color {
		if model.keypad.isInvalid { return Palette.danger }
		return model.keypad.text.isEmpty && !model.keypad.dnf ? Palette.white.opacity(0.22) : Palette.text
	}

	private var label: String {
		if model.engine.isSolving { return "Timing" }
		if model.engine.isInspecting { return "Inspection, \(model.engine.inspection?.text ?? "")" }
		return "Time, \(text)"
	}

	private func activate() {
		if model.engine.isSolving {
			if model.engine.stopsOnTouch { model.engine.finish() }
			return
		}
		guard model.touches.acceptsHolds() else { return }
		if model.settings.inspection, !model.engine.isInspecting {
			model.engine.startInspection()
		} else {
			model.engine.start()
		}
	}
}
