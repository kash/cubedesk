import SwiftUI

struct TouchSurface: UIViewRepresentable {
	let router: TouchRouter
	let listensToKeyboard: Bool

	func makeUIView(context: Context) -> TouchSurfaceView {
		TouchSurfaceView(router: router)
	}

	func updateUIView(_ view: TouchSurfaceView, context: Context) {
		view.listensToKeyboard = listensToKeyboard
	}
}

final class TouchSurfaceView: UIView {
	private let router: TouchRouter
	private let emptyInput = UIView()

	var listensToKeyboard = false {
		didSet { if listensToKeyboard != oldValue { scheduleFirstResponderUpdate() } }
	}

	init(router: TouchRouter) {
		self.router = router
		super.init(frame: .zero)
		isMultipleTouchEnabled = true
		isExclusiveTouch = false
		isAccessibilityElement = false
	}

	required init?(coder: NSCoder) {
		nil
	}

	override var canBecomeFirstResponder: Bool { listensToKeyboard }

	override var inputView: UIView? { emptyInput }

	override var keyCommands: [UIKeyCommand]? {
		let escape = UIKeyCommand(input: UIKeyCommand.inputEscape, modifierFlags: [], action: #selector(escapePressed))
		escape.wantsPriorityOverSystemBehavior = true
		return [escape]
	}

	@objc private func escapePressed() {
		_ = router.keyDown(.escape, at: .now)
	}

	override func didMoveToWindow() {
		super.didMoveToWindow()
		scheduleFirstResponderUpdate()
	}

	override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent?) {
		for touch in touches.sorted(by: { $0.timestamp < $1.timestamp }) {
			router.began(
				ObjectIdentifier(touch).hashValue,
				at: touch.location(in: nil),
				moment: TimerMoment(uptime: touch.timestamp)
			)
		}
	}

	override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent?) {
		for touch in touches { router.moved(ObjectIdentifier(touch).hashValue, to: touch.location(in: nil)) }
	}

	override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent?) {
		for touch in touches.sorted(by: { $0.timestamp < $1.timestamp }) {
			router.ended(
				ObjectIdentifier(touch).hashValue, at: touch.location(in: nil), moment: TimerMoment(uptime: touch.timestamp)
			)
		}
	}

	override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent?) {
		for touch in touches { router.cancelled(ObjectIdentifier(touch).hashValue) }
	}

	override func pressesBegan(_ presses: Set<UIPress>, with event: UIPressesEvent?) {
		let moment = event.map { TimerMoment(uptime: $0.timestamp) } ?? .now
		let unhandled = presses.filter { press in
			guard let key = press.key else { return true }
			return !router.keyDown(TimerKey(key), at: moment)
		}
		if !unhandled.isEmpty { super.pressesBegan(unhandled, with: event) }
	}

	override func pressesEnded(_ presses: Set<UIPress>, with event: UIPressesEvent?) {
		let moment = event.map { TimerMoment(uptime: $0.timestamp) } ?? .now
		for key in presses.compactMap(\.key) { router.keyUp(TimerKey(key), at: moment) }
		super.pressesEnded(presses, with: event)
	}

	override func pressesCancelled(_ presses: Set<UIPress>, with event: UIPressesEvent?) {
		router.cancelHold()
		super.pressesCancelled(presses, with: event)
	}

	private func scheduleFirstResponderUpdate() {
		DispatchQueue.main.async { [weak self] in self?.updateFirstResponder() }
	}

	private func updateFirstResponder() {
		if listensToKeyboard, window != nil {
			if !isFirstResponder { becomeFirstResponder() }
		} else if isFirstResponder {
			resignFirstResponder()
		}
	}
}

extension TimerKey {
	@MainActor init(_ key: UIKey) {
		switch key.keyCode {
		case .keyboardSpacebar: self = .space
		case .keyboardEscape: self = .escape
		case .keyboardDeleteOrBackspace: self = .keypad(.delete)
		case .keyboardReturnOrEnter, .keypadEnter: self = .keypad(.save)
		default:
			let digit = key.charactersIgnoringModifiers.first?.wholeNumberValue
			self = digit.map { .keypad(.digit($0)) } ?? .other
		}
	}
}
