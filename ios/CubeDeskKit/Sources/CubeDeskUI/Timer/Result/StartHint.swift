import SwiftUI

struct StartHint: View {
	let grip: TimerEngine.Grip
	let inspection: Bool
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	var body: some View {
		HStack(spacing: Spacing.s) {
			gesture
			instruction
				.foregroundStyle(Palette.secondaryText)
				.contentTransition(.opacity)
		}
		.font(.subheadline)
		.lineLimit(1)
		.minimumScaleFactor(0.7)
		.dynamicTypeSize(...DynamicTypeSize.accessibility1)
		.padding(.horizontal, Spacing.margin)
		.animation(reduceMotion ? nil : .easeOut(duration: 0.16), value: grip)
		.allowsHitTesting(false)
		.accessibilityRepresentation { instruction }
	}

	private var instruction: Text {
		let start = inspection ? "Tap" : "Touch and hold"
		let action = Text(grip == .ready ? "Lift your finger" : start)
			.fontWeight(.medium)
			.foregroundStyle(Palette.text)
		return inspection ? Text("\(action) to start inspection") : Text("\(action) to start")
	}

	private var tint: Color {
		switch grip {
		case .released: Palette.blue
		case .holding: Palette.waiting
		case .ready: Palette.ready
		}
	}

	private var gesture: some View {
		let lifted = grip == .ready && !reduceMotion
		return ZStack {
			Circle()
				.fill(tint.opacity(0.2))
				.strokeBorder(tint, lineWidth: 1.5)
				.frame(width: 12, height: 12)
				.background {
					if !reduceMotion, grip == .released {
						Circle().stroke(tint, lineWidth: 1)
							.phaseAnimator([false, true]) { ring, expanding in
								ring.scaleEffect(expanding ? 1.9 : 0.9)
									.opacity(expanding ? 0 : 0.8)
							} animation: { expanding in
								expanding ? .easeOut(duration: 1.3) : .linear(duration: 0.01).delay(1)
							}
					}
				}
				.offset(x: -3, y: -4)
			Image(systemName: "hand.point.up.left.fill")
				.font(.system(size: 15))
				.foregroundStyle(grip == .ready ? Palette.ready : Palette.text)
				.offset(x: lifted ? 5 : 2, y: lifted ? 5 : 3)
		}
		.frame(width: 22, height: 22)
	}
}
