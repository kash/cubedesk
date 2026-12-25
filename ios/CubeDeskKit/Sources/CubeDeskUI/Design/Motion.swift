import SwiftUI

public enum Motion {
	public static let press = Animation.spring(response: 0.22, dampingFraction: 0.7)
	public static let snappy = Animation.spring(response: 0.34, dampingFraction: 0.86)
	public static let smooth = Animation.spring(response: 0.55, dampingFraction: 0.9)
	public static let panel = Animation.spring(response: 0.42, dampingFraction: 0.88)
	public static let fade = Animation.easeOut(duration: 0.25)
}

public extension AnyTransition {
	static var settle: AnyTransition {
		.modifier(active: SettleModifier(amount: 1), identity: SettleModifier(amount: 0))
	}
}

private struct SettleModifier: ViewModifier {
	let amount: CGFloat
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	func body(content: Content) -> some View {
		content
			.opacity(1 - amount)
			.blur(radius: reduceMotion ? 0 : amount * 10)
			.offset(y: reduceMotion ? 0 : amount * 14)
	}
}
