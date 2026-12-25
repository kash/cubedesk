import SwiftUI

public enum Motion {
	public static let press = Animation.spring(response: 0.22, dampingFraction: 0.7)
	public static let snappy = Animation.spring(response: 0.34, dampingFraction: 0.86)
	public static let smooth = Animation.spring(response: 0.55, dampingFraction: 0.9)
	public static let panel = Animation.spring(response: 0.42, dampingFraction: 0.88)
	public static let fade = Animation.easeOut(duration: 0.25)
	public static let focus = Animation.spring(response: 0.5, dampingFraction: 0.88)
	public static let focusTravel: CGFloat = 132
}

public extension AnyTransition {
	static var settle: AnyTransition {
		.modifier(active: SettleModifier(amount: 1), identity: SettleModifier(amount: 0))
	}

	static func drift(x: CGFloat = 0, y: CGFloat = 0) -> AnyTransition {
		.modifier(active: DriftModifier(x: x, y: y, amount: 1), identity: DriftModifier(x: x, y: y, amount: 0))
	}
}

private struct DriftModifier: ViewModifier {
	let x: CGFloat
	let y: CGFloat
	let amount: CGFloat
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	func body(content: Content) -> some View {
		content
			.opacity(1 - amount)
			.offset(x: reduceMotion ? 0 : x * amount, y: reduceMotion ? 0 : y * amount)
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
