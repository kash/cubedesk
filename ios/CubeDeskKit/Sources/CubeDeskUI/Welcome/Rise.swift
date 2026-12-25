import SwiftUI

extension AnyTransition {
	static var rise: AnyTransition {
		.asymmetric(
			insertion: .modifier(active: Rise(isBelow: true), identity: Rise(isBelow: false)),
			removal: .opacity.animation(.easeOut(duration: 0.12))
		)
	}

	static var arrive: AnyTransition {
		.asymmetric(
			insertion: .opacity.animation(.easeOut(duration: 0.3).delay(0.16)),
			removal: .opacity.animation(.easeOut(duration: 0.12))
		)
	}
}

private struct Rise: ViewModifier {
	let isBelow: Bool
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	func body(content: Content) -> some View {
		content
			.visualEffect { [isShifted = isBelow && !reduceMotion] content, proxy in
				content.offset(y: isShifted ? proxy.size.height * 1.05 : 0)
			}
			.mask { Rectangle().padding(.horizontal, -Spacing.margin) }
			.opacity(isBelow && reduceMotion ? 0 : 1)
	}
}
