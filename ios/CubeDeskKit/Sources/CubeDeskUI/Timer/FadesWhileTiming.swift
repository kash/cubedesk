import SwiftUI

extension View {
	func fadesWhileTiming(_ model: TimerModel, reveal: Animation? = Motion.smooth) -> some View {
		modifier(FadesWhileTiming(model: model, reveal: reveal))
	}
}

private struct FadesWhileTiming: ViewModifier {
	let model: TimerModel
	let reveal: Animation?

	func body(content: Content) -> some View {
		let isVisible = model.showsChrome
		content
			.opacity(isVisible ? 1 : 0)
			.allowsHitTesting(isVisible && !model.app.ignoresTaps)
			.accessibilityHidden(!isVisible)
			.animation(isVisible ? reveal : .easeOut(duration: 0.16), value: isVisible)
	}
}
