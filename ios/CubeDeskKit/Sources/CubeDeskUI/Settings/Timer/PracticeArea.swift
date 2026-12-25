import CubeDeskCore
import SwiftUI

struct PracticeArea: View {
	let practice: PracticeTimer
	let holdTime: Double
	let font: TimerFont
	@GestureState private var isTouched = false

	var body: some View {
		VStack(spacing: Spacing.m) {
			TimeStrip(content: content, font: font, color: color, maximumSize: 260)
				.frame(maxHeight: 210)
			Text(hint)
				.font(.system(.body, weight: .medium))
				.foregroundStyle(practice.grip == .ready ? Palette.onAccent : Palette.secondaryText)
				.contentTransition(.opacity)
				.animation(practice.grip == .ready ? nil : Motion.fade, value: hint)
		}
		.frame(maxWidth: .infinity, maxHeight: .infinity)
		.contentShape(.rect)
		.gesture(touch)
		.onChange(of: isTouched) { if !isTouched { practice.cancelPress() } }
		.accessibilityElement(children: .ignore)
		.accessibilityLabel("Practice timer")
		.accessibilityValue(hint)
		.accessibilityAddTraits(.allowsDirectInteraction)
	}

	private var touch: some Gesture {
		DragGesture(minimumDistance: 0, coordinateSpace: .global)
			.updating($isTouched) { _, isTouched, _ in isTouched = true }
			.onChanged { practice.press(at: $0.location, holdTime: holdTime) }
			.onEnded { _ in practice.release() }
	}

	private var content: TimeStrip.Content {
		if practice.grip == .ready { return .text(TimeFormat.string(0)) }
		return switch practice.phase {
		case .running(let start): .running(since: start, decimals: 2)
		case .stopped(let time): .text(TimeFormat.string(time))
		case .resting: .text(TimeFormat.string(0))
		}
	}

	private var color: Color { practice.grip == .ready ? Palette.onAccent : Palette.text }

	private var hint: String {
		switch practice.grip {
		case .holding: "Keep holding"
		case .ready: "Let go to start"
		case .released: practice.isRunning ? "Tap to stop" : "Hold here to try it"
		}
	}
}
