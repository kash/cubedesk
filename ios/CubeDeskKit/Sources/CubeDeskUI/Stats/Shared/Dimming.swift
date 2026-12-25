import SwiftUI

extension View {
	func dims(while scrubber: Scrubber) -> some View {
		modifier(DimsWhileScrubbing(scrubber: scrubber))
	}
}

private struct DimsWhileScrubbing: ViewModifier {
	let scrubber: Scrubber

	func body(content: Content) -> some View {
		content
			.opacity(scrubber.isActive ? 0.25 : 1)
			.animation(Motion.fade, value: scrubber.isActive)
	}
}
