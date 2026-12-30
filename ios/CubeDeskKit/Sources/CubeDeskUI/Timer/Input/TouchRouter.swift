import CoreGraphics
import Foundation
import Observation

@MainActor
@Observable
final class TouchRouter {
	private struct Contact {
		let id: Int
		let origin: CGPoint
		let start: TimerMoment
		let canSwipe: Bool

		func distance(to point: CGPoint) -> CGSize {
			CGSize(width: point.x - origin.x, height: point.y - origin.y)
		}
	}

	private static let tapLimit = 0.24
	private static let edgeInset: CGFloat = 20

	var guideDrag: CGSize? { showsGuide ? swipe : nil }
	var holdRegion = CGRect.zero
	var scrambleRegion = CGRect.zero
	var onDrag: (CGSize) -> Void = { _ in }
	var onSwipe: ((TimerSwipe) -> Void)?
	var acceptsHolds: () -> Bool = { true }
	var acceptsTaps: () -> Bool = { true }
	var onCopyScramble: () -> Void = {}
	var onScramblePress: (Bool) -> Void = { _ in }
	var onKeypad: (KeypadKey) -> Bool = { _ in false }

	private let engine: TimerEngine
	private var touches: Set<Int> = []
	private var contact: Contact?
	private var swipe: CGSize?
	private var showsGuide = false
	private var pressingScramble = false {
		didSet { if pressingScramble != oldValue { onScramblePress(pressingScramble) } }
	}
	private var deadline: Task<Void, Never>?

	init(engine: TimerEngine) {
		self.engine = engine
	}

	func began(_ touch: Int, at point: CGPoint, moment: TimerMoment) {
		touches.insert(touch)
		if engine.isSolving { return stop(at: moment) }
		guard touches.count == 1 else { return cancelHold() }
		guard holdRegion.contains(point), engine.grip == .released else { return }

		let idle = !engine.isActive && acceptsTaps()
		let canSwipe = idle && onSwipe != nil && holdRegion.insetBy(dx: Self.edgeInset, dy: 0).contains(point)
		contact = Contact(id: touch, origin: point, start: moment, canSwipe: canSwipe)
		pressingScramble = idle && scrambleRegion.contains(point)
		guard acceptsHolds() else { return }
		if !pressingScramble && (!engine.rules().inspects || engine.isInspecting) {
			return engine.press(at: moment)
		}
		deadline = Task { [weak self] in
			try? await Task.sleep(until: moment.instant.advanced(by: .seconds(Self.tapLimit)), clock: .continuous)
			guard let self, !Task.isCancelled, !engine.isSolving, acceptsHolds() else { return }
			pressingScramble = false
			engine.press(at: moment)
		}
	}

	func moved(_ touch: Int, to point: CGPoint) {
		guard let contact, contact.id == touch else { return }
		let drag = contact.distance(to: point)
		let distance = hypot(drag.width, drag.height)
		if swipe == nil {
			guard distance > TimerSwipe.tolerance, engine.grip != .ready else { return }
			cancelPress()
			guard contact.canSwipe, !engine.isActive else {
				self.contact = nil
				return
			}
		}
		swipe = drag
		if !showsGuide && distance >= TimerSwipe.guideDistance { showsGuide = true }
		onDrag(drag)
	}

	func ended(_ touch: Int, at point: CGPoint, moment: TimerMoment) {
		guard touches.remove(touch) != nil else { return }
		defer { if touches.isEmpty { engine.liftedEverything() } }
		moved(touch, to: point)
		guard let contact, contact.id == touch else { return }
		self.contact = nil
		deadline?.cancel()
		if let swipe {
			clearSwipe()
			guard !engine.isActive, acceptsTaps(), let action = TimerSwipe(swipe) else { return }
			onSwipe?(action)
		} else if pressingScramble {
			pressingScramble = false
			if acceptsTaps() { onCopyScramble() }
		} else if !engine.isSolving, acceptsHolds() {
			if !engine.hasPress, engine.rules().inspects { engine.press(at: contact.start) }
			engine.release(at: moment)
		} else {
			cancelPress()
		}
	}

	func cancelled(_ touch: Int) {
		guard touches.remove(touch) != nil else { return }
		cancelHold()
		if touches.isEmpty { engine.liftedEverything() }
	}

	private func cancelPress() {
		deadline?.cancel()
		pressingScramble = false
		if engine.hasPress { engine.cancelPress() }
	}

	private func clearSwipe() {
		guard swipe != nil else { return }
		swipe = nil
		showsGuide = false
		onDrag(.zero)
	}

	func cancelHold() {
		clearSwipe()
		contact = nil
		cancelPress()
	}

	func keyDown(_ key: TimerKey, at moment: TimerMoment) -> Bool {
		if engine.isSolving {
			if key == .escape { engine.cancel() } else { stop(at: moment) }
			return true
		}
		if contact != nil { cancelHold() }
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
