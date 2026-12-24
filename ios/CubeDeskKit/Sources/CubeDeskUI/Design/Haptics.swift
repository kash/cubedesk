import CoreHaptics
#if os(iOS)
import UIKit
#endif

@MainActor
public final class Haptics {
	public static let shared = Haptics()

	public var isEnabled = true

	private let isSupported = CHHapticEngine.capabilitiesForHardware().supportsHaptics
	private var engine: CHHapticEngine?
	private var holdPlayer: (any CHHapticAdvancedPatternPlayer)?
	#if os(iOS)
	private let selectionGenerator = UISelectionFeedbackGenerator()
	private let noticeGenerator = UINotificationFeedbackGenerator()
	#endif

	private init() {}

	public func prepare() {
		#if os(iOS)
		selectionGenerator.prepare()
		noticeGenerator.prepare()
		#endif
		guard isSupported, engine == nil else { return }
		engine = try? CHHapticEngine()
		engine?.playsHapticsOnly = true
		engine?.isAutoShutdownEnabled = true
		engine?.resetHandler = { [weak self] in
			Task { @MainActor in try? await self?.engine?.start() }
		}
		engine?.start { _ in }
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
		play([Self.tap(0.75, 0.85)])
	}

	public func start() {
		play([Self.tap(0.9, 0.5)])
	}

	public func stop() {
		play([Self.tap(1, 0.75)])
	}

	public func turnTick(strength: Float = 0.5) {
		play([Self.tap(strength, 0.7)])
	}

	public func celebrate() {
		play([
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
		])
	}

	public func select() {
		guard isEnabled else { return }
		#if os(iOS)
		selectionGenerator.selectionChanged()
		selectionGenerator.prepare()
		#endif
	}

	public func succeed() {
		guard isEnabled else { return }
		#if os(iOS)
		noticeGenerator.notificationOccurred(.success)
		#endif
	}

	public func fail() {
		guard isEnabled else { return }
		#if os(iOS)
		noticeGenerator.notificationOccurred(.error)
		#endif
	}

	private var runningEngine: CHHapticEngine? {
		guard isEnabled, isSupported else { return nil }
		if engine == nil { prepare() }
		return engine
	}

	private func play(_ events: [CHHapticEvent]) {
		guard let engine = runningEngine else { return }
		guard let pattern = try? CHHapticPattern(events: events, parameters: []) else { return }
		engine.start { _ in }
		try? engine.makePlayer(with: pattern).start(atTime: CHHapticTimeImmediate)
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
