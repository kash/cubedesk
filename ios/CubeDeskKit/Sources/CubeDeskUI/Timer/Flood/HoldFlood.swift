import SwiftUI

struct HoldFlood: View {
	let grip: TimerEngine.Grip
	let isSolving: Bool
	let holdTime: Double
	let origin: CGPoint
	@State private var progress: CGFloat = 0
	@State private var opacity: Double = 0
	@State private var center = CGPoint.zero

	var body: some View {
		GeometryReader { proxy in
			let radius = Self.reach(from: center, in: proxy.size)
			Circle()
				.fill(Palette.green)
				.frame(width: radius * 2, height: radius * 2)
				.scaleEffect(progress)
				.opacity(opacity)
				.position(center)
		}
		.ignoresSafeArea()
		.allowsHitTesting(false)
		.accessibilityHidden(true)
		.onChange(of: grip) { follow(grip) }
	}

	private func follow(_ grip: TimerEngine.Grip) {
		switch grip {
		case .holding:
			var still = Transaction()
			still.disablesAnimations = true
			withTransaction(still) {
				center = origin
				progress = 0.02
				opacity = 0.26
			}
			withAnimation(.timingCurve(0.3, 0.2, 0.6, 1, duration: max(holdTime, 0.05))) { progress = 1 }
		case .ready:
			var instant = Transaction()
			instant.disablesAnimations = true
			withTransaction(instant) {
				if progress == 0 { center = origin }
				progress = 1
				opacity = 1
			}
		case .released where isSolving:
			withAnimation(.easeOut(duration: 0.24)) { opacity = 0 } completion: { settle() }
		case .released:
			withAnimation(.spring(response: 0.3, dampingFraction: 1)) {
				progress = 0
				opacity = 0
			}
		}
	}

	private func settle() {
		if grip == .released { progress = 0 }
	}

	private static func reach(from center: CGPoint, in size: CGSize) -> CGFloat {
		hypot(max(center.x, size.width - center.x), max(center.y, size.height - center.y)) + 4
	}
}
