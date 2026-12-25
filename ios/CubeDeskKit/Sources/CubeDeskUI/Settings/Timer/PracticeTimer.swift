import CubeDeskCore
import SwiftUI

@MainActor
@Observable
final class PracticeTimer {
	enum Phase: Equatable {
		case resting
		case running(since: ContinuousClock.Instant)
		case stopped(Double)
	}

	private(set) var phase = Phase.resting
	private(set) var grip = TimerEngine.Grip.released
	private(set) var origin = CGPoint.zero
	@ObservationIgnored private var isPressed = false
	@ObservationIgnored private var hold: Task<Void, Never>?

	var isRunning: Bool {
		if case .running = phase { true } else { false }
	}

	var showsControls: Bool { !isRunning && grip != .ready }

	func press(at point: CGPoint, holdTime: Double) {
		if isPressed { return }
		isPressed = true
		if case .running(let start) = phase {
			phase = .stopped(start.duration(to: .now) / .seconds(1))
			Haptics.shared.stop()
			return
		}
		origin = point
		grip = .holding
		Haptics.shared.holdRamp(over: max(holdTime, 0.05))
		hold = Task {
			try? await Task.sleep(for: .seconds(holdTime))
			if Task.isCancelled { return }
			grip = .ready
			Haptics.shared.ready()
		}
	}

	func release() {
		if grip == .ready {
			phase = .running(since: .now)
			Haptics.shared.start()
		}
		cancelPress()
	}

	func cancelPress() {
		isPressed = false
		hold?.cancel()
		Haptics.shared.cancelHold()
		grip = .released
	}

	func reset() {
		cancelPress()
		phase = .resting
	}
}
