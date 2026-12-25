import CoreGraphics
import Foundation

@MainActor
final class TouchRouter {
	var holdRegion = CGRect.zero
	var acceptsHolds: () -> Bool = { true }
	var onKeypad: (KeypadKey) -> Bool = { _ in false }

	private let engine: TimerEngine
	private var touches: Set<Int> = []

	init(engine: TimerEngine) {
		self.engine = engine
	}

	func began(_ touch: Int, at point: CGPoint, moment: TimerMoment) {
		touches.insert(touch)
		if engine.isSolving { return stop(at: moment) }
		guard acceptsHolds(), holdRegion.contains(point) else { return }
		engine.press(at: moment)
	}

	func ended(_ touch: Int, at moment: TimerMoment) {
		guard touches.remove(touch) != nil else { return }
		engine.release(at: moment)
		if touches.isEmpty { engine.liftedEverything() }
	}

	func cancelled(_ touch: Int) {
		guard touches.remove(touch) != nil else { return }
		cancelHold()
		if touches.isEmpty { engine.liftedEverything() }
	}

	func cancelHold() {
		engine.cancelPress()
	}

	func keyDown(_ key: TimerKey, at moment: TimerMoment) -> Bool {
		if engine.isSolving {
			if key == .escape { engine.cancel() } else { stop(at: moment) }
			return true
		}
		switch key {
		case .escape where engine.isInspecting:
			engine.cancel()
		case .space where acceptsHolds():
			engine.press(at: moment)
		case .keypad(let key):
			return onKeypad(key)
		default:
			return false
		}
		return true
	}

	func keyUp(_ key: TimerKey, at moment: TimerMoment) {
		if key == .space { engine.release(at: moment) }
		engine.liftedEverything()
	}

	private func stop(at moment: TimerMoment) {
		if engine.stopsOnTouch { engine.press(at: moment) }
	}
}
