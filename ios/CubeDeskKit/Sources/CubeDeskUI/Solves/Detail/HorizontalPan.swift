import SwiftUI
import UIKit

struct HorizontalPan: UIGestureRecognizerRepresentable {
	struct Value {
		let location: CGPoint
		let translation: CGSize
		let velocity: CGSize
	}

	var onBegin: () -> Void = {}
	let onChange: (Value) -> Void
	var onEnd: (Value) -> Void = { _ in }

	final class Coordinator: NSObject, UIGestureRecognizerDelegate {
		func gestureRecognizerShouldBegin(_ recognizer: UIGestureRecognizer) -> Bool {
			guard let pan = recognizer as? UIPanGestureRecognizer else { return true }
			let velocity = pan.velocity(in: pan.view)
			return abs(velocity.x) > abs(velocity.y)
		}
	}

	func makeCoordinator(converter: CoordinateSpaceConverter) -> Coordinator {
		Coordinator()
	}

	func makeUIGestureRecognizer(context: Context) -> UIPanGestureRecognizer {
		let recognizer = UIPanGestureRecognizer()
		recognizer.delegate = context.coordinator
		recognizer.maximumNumberOfTouches = 1
		return recognizer
	}

	func handleUIGestureRecognizerAction(_ recognizer: UIPanGestureRecognizer, context: Context) {
		let translation = context.converter.localTranslation ?? .zero
		let velocity = context.converter.localVelocity ?? .zero
		let value = Value(
			location: context.converter.localLocation,
			translation: CGSize(width: translation.x, height: translation.y),
			velocity: CGSize(width: velocity.x, height: velocity.y)
		)
		switch recognizer.state {
		case .began:
			onBegin()
			onChange(value)
		case .changed: onChange(value)
		case .ended, .cancelled, .failed: onEnd(value)
		default: break
		}
	}
}
