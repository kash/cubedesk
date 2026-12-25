import CoreGraphics
import Foundation

@MainActor
final class TouchRouter {
	private static let tapLimit = 0.22

	var holdRegion = CGRect.zero
	var scrambleRegion: CGRect?
	var acceptsHolds: () -> Bool = { true }
	var onTouch: () -> Void = {}
	var onScrambleTap: () -> Void = {}
	private(set) var lastPoint: CGPoint?
	var onKeypad: (KeypadKey) -> Bool = { _ in false }

	private let engine: TimerEngine
	private var touches: Set<Int> = []
	private var scrambleTouch: Int?
	private var delayedPress: Task<Void, Never>?

	init(engine: TimerEngine) {
		self.engine = engine
	}

	func began(_ touch: Int, at point: CGPoint, moment: TimerMoment) {
		let wasEmpty = touches.isEmpty
		touches.insert(touch)
		lastPoint = point
		onTouch()
		if engine.isSolving { return stop(at: moment) }
		guard acceptsHolds(), holdRegion.contains(point) else { return }
		guard wasEmpty, !engine.isInspecting, scrambleRegion?.contains(point) == true else {
			return engine.press(at: moment)
		}
		scrambleTouch = touch
		delayedPress = Task { [weak self] in
			try? await Task.sleep(until: moment.instant.advanced(by: .seconds(Self.tapLimit)), clock: .continuous)
			guard let self, !Task.isCancelled else { return }
			scrambleTouch = nil
			engine.press(at: moment)
		}
	}

	func ended(_ touch: Int, at moment: TimerMoment) {
		guard touches.remove(touch) != nil else { return }
		if scrambleTouch == touch {
			forgetScrambleTouch()
			onScrambleTap()
		} else {
			engine.release(at: moment)
		}
		if touches.isEmpty { engine.liftedEverything() }
	}

	func cancelled(_ touch: Int) {
		guard touches.remove(touch) != nil else { return }
		cancelHold()
		if touches.isEmpty { engine.liftedEverything() }
	}

	func cancelHold() {
		forgetScrambleTouch()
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

	private func forgetScrambleTouch() {
		delayedPress?.cancel()
		delayedPress = nil
		scrambleTouch = nil
	}
}
