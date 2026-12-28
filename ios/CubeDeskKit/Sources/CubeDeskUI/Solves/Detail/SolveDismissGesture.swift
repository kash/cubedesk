import SwiftUI
import UIKit

struct SolveDismissGesture: UIGestureRecognizerRepresentable {
	let onChange: (CGFloat) -> Void
	let onEnd: (Bool) -> Void

	final class Coordinator: NSObject, UIGestureRecognizerDelegate {
		func gestureRecognizer(_ recognizer: UIGestureRecognizer, shouldReceive touch: UITouch) -> Bool {
			var view = touch.view
			while let current = view, current !== recognizer.view {
				if current is UITextField || current is UITextView { return false }
				if let scroll = current as? UIScrollView {
					return scroll.contentOffset.y <= -scroll.adjustedContentInset.top + 0.5
				}
				view = current.superview
			}
			return true
		}

		func gestureRecognizerShouldBegin(_ recognizer: UIGestureRecognizer) -> Bool {
			guard let pan = recognizer as? UIPanGestureRecognizer else { return false }
			let velocity = pan.velocity(in: nil)
			return velocity.y > abs(velocity.x)
		}

		func gestureRecognizer(
			_ recognizer: UIGestureRecognizer, shouldBeRequiredToFailBy other: UIGestureRecognizer
		) -> Bool {
			guard let scroll = other.view as? UIScrollView else { return false }
			return other === scroll.panGestureRecognizer
		}
	}

	func makeCoordinator(converter: CoordinateSpaceConverter) -> Coordinator {
		Coordinator()
	}

	func makeUIGestureRecognizer(context: Context) -> UIPanGestureRecognizer {
		let pan = UIPanGestureRecognizer()
		pan.delegate = context.coordinator
		pan.maximumNumberOfTouches = 1
		return pan
	}

	func handleUIGestureRecognizerAction(_ pan: UIPanGestureRecognizer, context: Context) {
		let distance = max(0, pan.translation(in: nil).y)
		switch pan.state {
		case .began, .changed: onChange(distance)
		case .ended:
			let projectedDistance = distance + pan.velocity(in: nil).y * 0.18
			onEnd(distance > 0 && projectedDistance > 140)
		case .cancelled, .failed: onEnd(false)
		default: break
		}
	}
}
