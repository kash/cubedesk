import SwiftUI

struct GoldFlood: View {
	static let gatherTime = 0.42

	let isShown: Bool
	let center: CGPoint
	@State private var reach: CGFloat = 0
	@State private var opacity: Double = 1
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	var body: some View {
		GeometryReader { proxy in
			let radius = hypot(max(center.x, proxy.size.width - center.x), max(center.y, proxy.size.height - center.y)) + 4
			Circle()
				.fill(Palette.best)
				.frame(width: radius * 2, height: radius * 2)
				.scaleEffect(max(reach, 0.0001))
				.opacity(opacity)
				.position(center)
		}
		.allowsHitTesting(false)
		.onChange(of: isShown) {
			if reduceMotion { return fade() }
			withAnimation(
				isShown ? .timingCurve(0.16, 0.8, 0.24, 1, duration: 0.6) : .timingCurve(0.6, 0, 0.7, 0.3, duration: Self.gatherTime)
			) { reach = isShown ? 1 : 0 }
		}
	}

	private func fade() {
		if isShown {
			opacity = 0
			reach = 1
		}
		withAnimation(Motion.fade) { opacity = isShown ? 1 : 0 }
	}
}
