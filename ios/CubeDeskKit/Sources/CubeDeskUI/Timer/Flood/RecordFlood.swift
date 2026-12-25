import SwiftUI

struct RecordFlood: View {
	let isShown: Bool
	let center: UnitPoint
	@State private var progress: CGFloat = 0
	@State private var opacity: Double = 1
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	var body: some View {
		GeometryReader { proxy in
			let diameter = hypot(proxy.size.width, proxy.size.height) * 1.5
			Circle()
				.fill(Palette.best)
				.frame(width: diameter, height: diameter)
				.scaleEffect(progress)
				.opacity(opacity)
				.position(x: proxy.size.width * center.x, y: proxy.size.height * center.y)
		}
		.ignoresSafeArea()
		.allowsHitTesting(false)
		.accessibilityHidden(true)
		.onChange(of: isShown) { follow() }
	}

	private func follow() {
		if isShown {
			progress = reduceMotion ? 1 : 0.02
			opacity = reduceMotion ? 0 : 1
			withAnimation(reduceMotion ? Motion.fade : .timingCurve(0.2, 0.7, 0.2, 1, duration: 0.5)) {
				progress = 1
				opacity = 1
			}
		} else {
			withAnimation(.easeOut(duration: 0.22)) { opacity = 0 } completion: {
				if !isShown { progress = 0 }
			}
		}
	}
}
