import SwiftUI

extension View {
	func fadesWhileTiming(_ model: TimerModel) -> some View {
		modifier(FadesWhileTiming(model: model))
	}
}

private struct FadesWhileTiming: ViewModifier {
	let model: TimerModel

	func body(content: Content) -> some View {
		let isVisible = model.showsChrome
		content
			.opacity(isVisible ? 1 : 0)
			.allowsHitTesting(isVisible && !model.app.ignoresTaps)
			.accessibilityHidden(!isVisible)
			.animation(isVisible ? Motion.smooth : .easeOut(duration: 0.16), value: isVisible)
	}
}
