#if os(iOS)
import SwiftUI
import UIKit.UIGestureRecognizerSubclass

struct ScrubGesture: UIGestureRecognizerRepresentable {
	let onMove: (CGPoint) -> Void
	let onTap: (CGPoint) -> Void
	let onEnd: () -> Void

	func makeUIGestureRecognizer(context: Context) -> ScrubRecognizer {
		ScrubRecognizer()
	}

	func handleUIGestureRecognizerAction(_ recognizer: ScrubRecognizer, context: Context) {
		let location = context.converter.localLocation
		switch recognizer.state {
		case .began, .changed: onMove(location)
		case .ended where recognizer.isTap: onTap(location)
		case .ended, .cancelled, .failed: onEnd()
		default: break
		}
	}
}

final class ScrubRecognizer: UIGestureRecognizer {
	private static let holdDelay = Duration.milliseconds(180)
	private static let slop: CGFloat = 8

	private(set) var isTap = false
	private var start = CGPoint.zero
	private var hold: Task<Void, Never>?

	override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent) {
		guard numberOfTouches == 1, let touch = touches.first else {
			state = state == .possible ? .failed : .cancelled
			return
		}
		start = touch.location(in: view)
		hold = Task { [weak self] in
			try? await Task.sleep(for: Self.holdDelay)
			if Task.isCancelled { return }
			self?.beginIfPossible()
		}
	}

	override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent) {
		if state == .began || state == .changed {
			state = .changed
			return
		}
		guard state == .possible, let point = touches.first?.location(in: view) else { return }
		let horizontal = abs(point.x - start.x)
		let vertical = abs(point.y - start.y)
		if vertical > Self.slop, vertical >= horizontal {
			state = .failed
		} else if horizontal > Self.slop {
			beginIfPossible()
		}
	}

	override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent) {
		isTap = state == .possible
		state = .ended
	}

	override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent) {
		state = .cancelled
	}

	override func reset() {
		hold?.cancel()
		hold = nil
		isTap = false
	}

	private func beginIfPossible() {
		if state == .possible { state = .began }
	}
}
#endif
