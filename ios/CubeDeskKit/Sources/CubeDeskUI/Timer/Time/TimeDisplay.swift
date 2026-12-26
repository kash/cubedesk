import CubeDeskCore
import SwiftUI

struct TimeDisplay: View {
	let model: TimerModel
	let maximumSize: CGFloat
	@Environment(\.isTimerCovered) private var isCovered

	var body: some View {
		TimeStrip(content: content, font: model.font, color: color, maximumSize: maximumSize)
			.allowsHitTesting(false)
			.opacity(isCovered ? 0 : 1)
			.background { if isCovered { place } }
			.accessibilityElement()
			.accessibilityLabel(label)
			.accessibilityAddTraits(.updatesFrequently)
			.accessibilityAction { activate() }
			.accessibilityIdentifier("time")
	}

	private var place: some View {
		GeometryReader { proxy in
			Color.clear.preference(
				key: TimePlaceKey.self,
				value: TimePlace(frame: proxy.frame(in: .global), size: maximumSize, font: model.font, text: text)
			)
		}
	}

	private var content: TimeStrip.Content {
		if case .solving(let start) = model.engine.phase {
			return model.settings.hideTimeWhenSolving
				? .text("solve") : .running(since: start.instant, decimals: model.decimals)
		}
		return .text(text)
	}

	private var text: String {
		if let stage = model.engine.inspection { return stage.text }
		if model.usesKeypad { return model.keypad.preview(decimals: model.decimals) }
		let time = model.settings.zeroOutTimeAfterSolve ? 0 : model.latest.solve?.time ?? 0
		return TimeFormat.string(time, decimals: model.decimals)
	}

	private var color: Color {
		switch model.engine.grip {
		case .holding: return Palette.waiting
		case .ready: return Palette.ready
		case .released: break
		}
		switch model.engine.inspection {
		case .counting(let left):
			let elapsed = model.settings.inspectionDelay - left
			return elapsed >= 12 ? Palette.danger : elapsed >= 8 ? Palette.waiting : Palette.text
		case .plusTwo, .dnf: return Palette.danger
		case nil: break
		}
		if model.usesKeypad { return keypadColor }
		let showsDNF = !model.engine.isSolving && !model.settings.zeroOutTimeAfterSolve && model.latest.solve?.dnf == true
		return showsDNF ? Palette.danger : Palette.text
	}

	private var keypadColor: Color {
		if model.keypad.isInvalid { return Palette.danger }
		return model.keypad.text.isEmpty && !model.keypad.dnf ? Palette.tertiaryText : Palette.text
	}

	private var label: String {
		if model.engine.isSolving { return "Timing" }
		if model.engine.isInspecting { return "Inspection, \(text)" }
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
