import SwiftUI

struct HoldHint: View {
	let beat: WelcomeBeat
	@State private var isBreathing = false
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	private var isPressed: Bool {
		beat == .holding || beat == .ready
	}

	var body: some View {
		ZStack {
			Circle()
				.stroke(Palette.white.opacity(0.16), lineWidth: 1.5)
				.scaleEffect(isBreathing && !isPressed ? 1.16 : 1)
				.opacity(isBreathing && !isPressed ? 0.35 : 1)
			Circle()
				.trim(from: 0, to: isPressed ? 1 : 0)
				.stroke(tint, style: StrokeStyle(lineWidth: 3, lineCap: .round))
				.rotationEffect(.degrees(-90))
				.opacity(isPressed ? 1 : 0)
				.animation(isPressed ? .linear(duration: WelcomeScript.holdDuration) : Motion.fade, value: isPressed)
			Circle()
				.fill(isPressed ? tint : Palette.white)
				.padding(isPressed ? 14 : 22)
				.opacity(isPressed ? 0.9 : 0.92)
		}
		.frame(width: 64, height: 64)
		.animation(Motion.snappy, value: beat)
		.onAppear {
			guard !reduceMotion else { return }
			withAnimation(.easeInOut(duration: 1.3).repeatForever(autoreverses: true)) { isBreathing = true }
		}
		.accessibilityHidden(true)
	}

	private var tint: Color {
		beat == .ready ? Palette.ready : Palette.waiting
	}
}
