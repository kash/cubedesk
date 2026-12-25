import CoreGraphics
import Foundation

@MainActor
final class TouchRouter {
	private static let tapLimit = 0.24
	private static let slip: CGFloat = 32

	var holdRegion = CGRect.zero
	var controls: [TimerAction: CGRect] = [:]
	var acceptsHolds: () -> Bool = { true }
	var acceptsTaps: () -> Bool = { true }
	var onTap: (TimerAction) -> Void = { _ in }
	var onPress: (TimerAction?) -> Void = { _ in }
	var onKeypad: (KeypadKey) -> Bool = { _ in false }

	private let engine: TimerEngine
	private var touches: Set<Int> = []
	private var pressed: (touch: Int, action: TimerAction)?
	private var delayedPress: Task<Void, Never>?

	init(engine: TimerEngine) {
		self.engine = engine
	}

	func began(_ touch: Int, at point: CGPoint, moment: TimerMoment) {
		let isFirst = touches.isEmpty
		touches.insert(touch)
		if engine.isSolving { return stop(at: moment) }
		if isFirst, acceptsTaps(), let action = controls.first(where: { $0.value.contains(point) })?.key {
			return press(action, with: touch, at: point, moment: moment)
		}
		guard acceptsHolds(), holdRegion.contains(point) else { return }
		engine.press(at: moment)
	}

	private func press(_ action: TimerAction, with touch: Int, at point: CGPoint, moment: TimerMoment) {
		pressed = (touch, action)
		onPress(action)
		guard acceptsHolds(), holdRegion.contains(point) else { return }
		delayedPress = Task { [weak self] in
			try? await Task.sleep(until: moment.instant.advanced(by: .seconds(Self.tapLimit)), clock: .continuous)
			guard let self, !Task.isCancelled else { return }
			releaseControl()
			engine.press(at: moment)
		}
	}

	private func releaseControl() {
		delayedPress?.cancel()
		delayedPress = nil
		pressed = nil
		onPress(nil)
	}

	func ended(_ touch: Int, at point: CGPoint, moment: TimerMoment) {
		guard touches.remove(touch) != nil else { return }
		if let pressed, pressed.touch == touch {
			let frame = controls[pressed.action]?.insetBy(dx: -Self.slip, dy: -Self.slip)
			releaseControl()
			if frame?.contains(point) == true { onTap(pressed.action) }
		} else if engine.grip != .holding || touches.isEmpty {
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
		if pressed != nil { releaseControl() }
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
