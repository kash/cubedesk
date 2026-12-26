import CoreHaptics
import UIKit

@MainActor
public final class Haptics {
	public static let shared = Haptics()

	private enum Pattern: Hashable {
		case tap(strength: Float, sharp: Float)
		case celebration

		static let ready = tap(strength: 0.75, sharp: 0.85)
		static let start = tap(strength: 0.9, sharp: 0.5)
		static let stop = tap(strength: 1, sharp: 0.75)
	}

	private let isSupported = CHHapticEngine.capabilitiesForHardware().supportsHaptics
	private var engine: CHHapticEngine?
	private var isMakingEngine = false
	private var staysReady = false
	private var players: [Pattern: any CHHapticPatternPlayer] = [:]
	private var holdPlayer: (any CHHapticAdvancedPatternPlayer)?
	private let selectionGenerator = UISelectionFeedbackGenerator()
	private let noticeGenerator = UINotificationFeedbackGenerator()

	private init() {
		Task {
			let activations = NotificationCenter.default.notifications(named: UIApplication.didBecomeActiveNotification)
			for await _ in activations.map({ _ in () }) { wake() }
		}
	}

	public func prepare() {
		selectionGenerator.prepare()
		noticeGenerator.prepare()
		staysReady = true
		guard isSupported else { return }
		if engine != nil { return wake() }
		if isMakingEngine { return }
		isMakingEngine = true
		Task.detached(priority: .userInitiated) {
			let made = try? CHHapticEngine()
			await self.adopt(made)
		}
	}

	public func rest() {
		staysReady = false
		engine?.isAutoShutdownEnabled = true
	}

	public func holdRamp(over duration: TimeInterval) {
		cancelHold()
		let hum = CHHapticEvent(
			eventType: .hapticContinuous,
			parameters: [Self.intensity(0.55), Self.sharpness(0.18)],
			relativeTime: 0,
			duration: duration
		)
		let swell = CHHapticParameterCurve(
			parameterID: .hapticIntensityControl,
			controlPoints: [.init(relativeTime: 0, value: 0.12), .init(relativeTime: duration, value: 1)],
			relativeTime: 0
		)
		let edge = CHHapticParameterCurve(
			parameterID: .hapticSharpnessControl,
			controlPoints: [.init(relativeTime: 0, value: 0), .init(relativeTime: duration, value: 0.45)],
			relativeTime: 0
		)
		guard let engine = runningEngine else { return }
		guard let pattern = try? CHHapticPattern(events: [hum], parameterCurves: [swell, edge]) else { return }
		holdPlayer = try? engine.makeAdvancedPlayer(with: pattern)
		try? holdPlayer?.start(atTime: CHHapticTimeImmediate)
	}

	public func cancelHold() {
		try? holdPlayer?.stop(atTime: CHHapticTimeImmediate)
		holdPlayer = nil
	}

	public func ready() {
		play(.ready)
	}

	public func start() {
		play(.start)
	}

	public func stop() {
		play(.stop)
	}

	public func turnTick(strength: Float = 0.5) {
		play(.tap(strength: strength, sharp: 0.7))
	}

	public func celebrate() {
		play(.celebration)
	}

	public func select() {
		selectionGenerator.selectionChanged()
		selectionGenerator.prepare()
	}

	public func succeed() {
		noticeGenerator.notificationOccurred(.success)
	}

	public func fail() {
		noticeGenerator.notificationOccurred(.error)
	}

	private var runningEngine: CHHapticEngine? {
		guard isSupported else { return nil }
		if engine == nil { adopt(try? CHHapticEngine()) }
		return engine
	}

	private func adopt(_ made: CHHapticEngine?) {
		isMakingEngine = false
		guard engine == nil, let made else { return }
		made.playsHapticsOnly = true
		made.isAutoShutdownEnabled = true
		made.resetHandler = { @Sendable [weak self] in
			Task { @MainActor in self?.restart() }
		}
		engine = made
		wake()
		for pattern in [Pattern.ready, .start, .stop] { _ = try? player(for: pattern, in: made) }
	}

	private func wake() {
		guard staysReady, let engine else { return }
		engine.isAutoShutdownEnabled = false
		engine.start(completionHandler: nil)
	}

	private func restart() {
		players = [:]
		holdPlayer = nil
		engine?.start(completionHandler: nil)
	}

	private func play(_ pattern: Pattern) {
		guard let engine = runningEngine else { return }
		engine.start(completionHandler: nil)
		do {
			try player(for: pattern, in: engine).start(atTime: CHHapticTimeImmediate)
		} catch {
			players[pattern] = nil
			try? engine.start()
			try? player(for: pattern, in: engine).start(atTime: CHHapticTimeImmediate)
		}
	}

	private func player(for pattern: Pattern, in engine: CHHapticEngine) throws -> any CHHapticPatternPlayer {
		if let player = players[pattern] { return player }
		let player = try engine.makePlayer(with: CHHapticPattern(events: events(for: pattern), parameters: []))
		players[pattern] = player
		return player
	}

	private func events(for pattern: Pattern) -> [CHHapticEvent] {
		switch pattern {
		case .tap(let strength, let sharp):
			[Self.tap(strength, sharp)]
		case .celebration:
			[
				Self.tap(1, 0.6),
				CHHapticEvent(
					eventType: .hapticContinuous,
					parameters: [
						Self.intensity(0.45), Self.sharpness(0.1),
						CHHapticEventParameter(parameterID: .attackTime, value: 0.02),
						CHHapticEventParameter(parameterID: .releaseTime, value: 0.5),
					],
					relativeTime: 0.04,
					duration: 0.35
				),
				Self.tap(0.5, 0.4, at: 0.16),
				Self.tap(0.32, 0.35, at: 0.3),
				Self.tap(0.18, 0.3, at: 0.46),
			]
		}
	}

	private static func tap(_ strength: Float, _ sharp: Float, at time: TimeInterval = 0) -> CHHapticEvent {
		CHHapticEvent(eventType: .hapticTransient, parameters: [intensity(strength), sharpness(sharp)], relativeTime: time)
	}

	private static func intensity(_ value: Float) -> CHHapticEventParameter {
		CHHapticEventParameter(parameterID: .hapticIntensity, value: value)
	}

	private static func sharpness(_ value: Float) -> CHHapticEventParameter {
		CHHapticEventParameter(parameterID: .hapticSharpness, value: value)
	}
}
