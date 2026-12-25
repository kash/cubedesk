import CubeDeskCore
import SwiftUI

struct PracticeArea: View {
	let holdTime: Double
	let font: TimerFont
	let decimals: Int
	@State private var practice = PracticeTimer()
	@GestureState private var isTouched = false

	var body: some View {
		VStack(spacing: Spacing.xs) {
			TimeStrip(content: content, font: font, color: color, maximumSize: 76)
				.frame(height: 76)
			Text(hint)
				.font(.subheadline)
				.foregroundStyle(Palette.secondaryText)
				.multilineTextAlignment(.center)
				.contentTransition(.opacity)
				.animation(Motion.fade, value: hint)
		}
		.padding(Spacing.l)
		.frame(maxWidth: .infinity, maxHeight: .infinity)
		.panel()
		.contentShape(.rect)
		.gesture(touch)
		.onChange(of: isTouched) { if !isTouched { practice.cancelPress() } }
		.accessibilityElement(children: .ignore)
		.accessibilityLabel("Practice timer")
		.accessibilityValue(hint)
		.accessibilityAddTraits(.allowsDirectInteraction)
		.onAppear { Haptics.shared.prepare() }
		.onDisappear(perform: practice.reset)
	}

	private var touch: some Gesture {
		DragGesture(minimumDistance: 0)
			.updating($isTouched) { _, isTouched, _ in isTouched = true }
			.onChanged { _ in practice.press(holdTime: holdTime) }
			.onEnded { _ in practice.release() }
	}

	private var content: TimeStrip.Content {
		switch practice.phase {
		case .running(let start): .running(since: start, decimals: decimals)
		case .stopped(let time): .text(TimeFormat.string(time, decimals: decimals))
		case .resting: .text(TimeFormat.string(0, decimals: decimals))
		}
	}

	private var color: Color {
		switch practice.grip {
		case .holding: Palette.waiting
		case .ready: Palette.ready
		case .released: Palette.text
		}
	}

	private var hint: String {
		switch practice.grip {
		case .holding: "Keep holding"
		case .ready: "Let go to start"
		case .released: practice.isRunning ? "Tap to stop" : "Hold here to try it"
		}
	}
}
