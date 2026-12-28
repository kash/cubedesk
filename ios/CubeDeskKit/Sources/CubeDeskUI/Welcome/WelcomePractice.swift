import CubeDeskCore
import SwiftUI

@MainActor
@Observable
final class WelcomePractice {
	let engine = TimerEngine()
	let touches: TouchRouter
	private(set) var time: Double?

	init() {
		touches = TouchRouter(engine: engine)
		touches.holdRegion = .infinite
		engine.onEvent = { [weak self] event in
			switch event {
			case .ready: Haptics.shared.ready()
			case .started: Haptics.shared.start()
			case .finished(let result):
				self?.time = result.time
				Haptics.shared.stop()
			default: break
			}
		}
	}

	var hint: String {
		if engine.isSolving { return "Tap the preview to stop." }
		switch engine.grip {
		case .ready: return "Lift your finger to start."
		case .holding: return "Keep holding until it turns green."
		case .released:
			if time != nil { return "Practice times stay out of your history." }
			return "Hold the preview until it turns green."
		}
	}

	var color: Color {
		switch engine.grip {
		case .holding: Palette.waiting
		case .ready: Palette.ready
		case .released: Palette.text
		}
	}

	func content(decimals: Int) -> TimeStrip.Content {
		if case .solving(let start) = engine.phase {
			return .running(since: start.instant, decimals: decimals)
		}
		return .text(TimeFormat.string(time ?? 0, decimals: decimals))
	}

	func reset() {
		engine.cancel()
		engine.liftedEverything()
		time = nil
	}
}
