import CubeDeskCore
import SwiftUI

struct HoldDemo: View {
	private enum Phase: Equatable {
		case resting, holding, ready
		case running(since: ContinuousClock.Instant)
		case stopped(Double)
	}

	let freezeTime: Double
	let font: TimerFont
	@State private var phase = Phase.resting
	@State private var isPressed = false
	@GestureState private var isTouched = false
	@State private var hold: Task<Void, Never>?
	@ScaledMetric(relativeTo: .largeTitle) private var size: CGFloat = 84

	var body: some View {
		VStack(spacing: Spacing.l) {
			TimelineView(.animation(paused: !isRunning)) { _ in
				Text(time)
					.font(font.font(size: min(size, 120), weight: .medium))
					.foregroundStyle(tint)
					.lineLimit(1)
					.minimumScaleFactor(0.5)
			}
			Text(hint)
				.font(.body)
				.foregroundStyle(Palette.secondaryText)
				.contentTransition(.opacity)
		}
		.padding(Spacing.l)
		.frame(maxWidth: .infinity, maxHeight: .infinity)
		.contentShape(.rect)
		.gesture(touch)
		.onChange(of: isTouched) { if !isTouched { cancelPress() } }
		.animation(Motion.press, value: phase)
		.accessibilityElement(children: .combine)
		.accessibilityLabel("Practice timer")
		.accessibilityValue(hint)
		.accessibilityAddTraits(.allowsDirectInteraction)
		.onAppear { Haptics.shared.prepare() }
		.onDisappear(perform: reset)
	}

	private var touch: some Gesture {
		DragGesture(minimumDistance: 0)
			.updating($isTouched) { _, isTouched, _ in isTouched = true }
			.onChanged { _ in press() }
			.onEnded { _ in release() }
	}

	private var isRunning: Bool {
		if case .running = phase { true } else { false }
	}

	private var time: String {
		switch phase {
		case .running(let start): TimeFormat.string(start.duration(to: .now) / .seconds(1))
		case .stopped(let time): TimeFormat.string(time)
		default: TimeFormat.string(0)
		}
	}

	private var hint: String {
		switch phase {
		case .resting, .stopped: "Hold to try it"
		case .holding: "Keep holding"
		case .ready: "Let go"
		case .running: "Tap to stop"
		}
	}

	private var tint: Color {
		switch phase {
		case .holding: Palette.waiting
		case .ready: Palette.ready
		default: Palette.text
		}
	}

	private func press() {
		if isPressed { return }
		isPressed = true
		if case .running(let start) = phase {
			phase = .stopped(start.duration(to: .now) / .seconds(1))
			Haptics.shared.stop()
			return
		}
		phase = .holding
		Haptics.shared.holdRamp(over: max(freezeTime, 0.05))
		hold = Task {
			try? await Task.sleep(for: .seconds(freezeTime))
			if Task.isCancelled { return }
			phase = .ready
			Haptics.shared.ready()
		}
	}

	private func release() {
		let isReady = phase == .ready
		cancelPress()
		if isReady {
			phase = .running(since: .now)
			Haptics.shared.start()
		}
	}

	private func cancelPress() {
		isPressed = false
		hold?.cancel()
		Haptics.shared.cancelHold()
		if phase == .holding || phase == .ready { phase = .resting }
	}

	private func reset() {
		cancelPress()
		phase = .resting
	}
}
