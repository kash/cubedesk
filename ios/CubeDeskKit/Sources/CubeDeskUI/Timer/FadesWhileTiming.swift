import SwiftUI

extension View {
	func fadesWhileTiming(_ model: TimerModel) -> some View {
		modifier(FadesWhileTiming(isVisible: model.showsChrome))
	}
}

private struct FadesWhileTiming: ViewModifier {
	let isVisible: Bool

	func body(content: Content) -> some View {
		content
			.opacity(isVisible ? 1 : 0)
			.allowsHitTesting(isVisible)
			.accessibilityHidden(!isVisible)
			.animation(isVisible ? Motion.smooth : .easeOut(duration: 0.16), value: isVisible)
	}
}
