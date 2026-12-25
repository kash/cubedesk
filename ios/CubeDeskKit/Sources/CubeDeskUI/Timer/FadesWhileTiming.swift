import SwiftUI

extension View {
	func fadesWhileTiming(_ model: TimerModel) -> some View {
		modifier(FadesWhileTiming(isVisible: model.showsChrome, acceptsTaps: !model.app.ignoresTaps))
	}
}

private struct FadesWhileTiming: ViewModifier {
	let isVisible: Bool
	let acceptsTaps: Bool

	func body(content: Content) -> some View {
		content
			.opacity(isVisible ? 1 : 0)
			.allowsHitTesting(isVisible && acceptsTaps)
			.accessibilityHidden(!isVisible)
			.animation(isVisible ? Motion.smooth : .easeOut(duration: 0.16), value: isVisible)
	}
}
