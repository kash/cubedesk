import CubeDeskCore
import Foundation
import Observation

@MainActor
@Observable
final class TimerEngine {
	enum Phase: Equatable {
		case idle
		case inspecting(since: TimerMoment)
		case solving(since: TimerMoment)
		case done
	}

	enum Grip: Equatable {
		case released, holding, ready
	}

	enum Event: Equatable {
		case ready
		case inspectionStarted
		case inspectionSecond(Int)
		case started
		case finished(TimedSolve)
		case cancelled(wasSolving: Bool)
	}

	private static let graceAfterSolve = 0.25

	private(set) var phase = Phase.idle {
		didSet { updateChrome() }
	}
	private(set) var grip = Grip.released {
		didSet { updateChrome() }
	}
	private(set) var showsChrome = true
	private(set) var inspection: InspectionStage?
	var stopsOnTouch = true

	@ObservationIgnored var rules: () -> TimerRules = { TimerRules() }
	@ObservationIgnored var onEvent: ((Event) -> Void)?
	@ObservationIgnored private var pressedAt: TimerMoment?
	@ObservationIgnored private var finishedAt: TimerMoment?
	@ObservationIgnored private var needsLift = false
	@ObservationIgnored private var penalty = Solve.Penalty.none
	@ObservationIgnored private var holdTimer: Task<Void, Never>?
	@ObservationIgnored private var inspectionTimer: Task<Void, Never>?

	var isSolving: Bool {
		if case .solving = phase { true } else { false }
	}

	var isInspecting: Bool {
		if case .inspecting = phase { true } else { false }
	}

	var isActive: Bool { isSolving || isInspecting }
	var hasPress: Bool { pressedAt != nil }

	func press(at moment: TimerMoment = .now) {
		if isSolving {
			needsLift = true
			finish(at: moment)
			return
		}
		guard grip == .released, !needsLift else { return }

		let rules = rules()
		if rules.inspects, !isInspecting {
			if let finishedAt, moment.seconds(since: finishedAt) < Self.graceAfterSolve { return }
			pressedAt = moment
			grip = .ready
			onEvent?(.ready)
			return
		}

		pressedAt = moment
		grip = .holding
		let readyAt = moment.advanced(by: rules.freezeTime)
		guard readyAt.instant > .now else { return becomeReady() }
		holdTimer = Task { [weak self] in
			try? await Task.sleep(until: readyAt.instant, tolerance: .zero, clock: .continuous)
			if !Task.isCancelled { self?.becomeReady() }
		}
	}

	func release(at moment: TimerMoment = .now) {
		guard let pressedAt, grip != .released else { return }
		let rules = rules()
		if rules.inspects, !isInspecting {
			startInspection(at: moment)
		} else if moment.seconds(since: pressedAt) >= rules.freezeTime {
			start(at: moment)
		}
		cancelPress()
	}

	func cancelPress() {
		holdTimer?.cancel()
		holdTimer = nil
		pressedAt = nil
		grip = .released
	}

	func liftedEverything() {
		needsLift = false
	}

	func show(_ grip: Grip) {
		guard !isSolving, grip != self.grip else { return }
		self.grip = grip
		if grip == .ready { onEvent?(.ready) }
	}

	func start(at moment: TimerMoment = .now, penalty: Solve.Penalty? = nil, stopsOnTouch: Bool = true) {
		guard !isSolving else { return }
		self.stopsOnTouch = stopsOnTouch
		self.penalty = penalty ?? inspectionPenalty(at: moment)
		endInspection()
		phase = .solving(since: moment)
		cancelPress()
		onEvent?(.started)
	}

	func finish(at moment: TimerMoment = .now, time: Double? = nil) {
		guard case .solving(let start) = phase else { return }
		let measured = max(time ?? moment.seconds(since: start), 0)
		let milliseconds = (measured * 1000).rounded()
		finishedAt = moment
		phase = .done
		grip = .released
		let solve = TimedSolve(
			time: milliseconds / 1000,
			startedAt: start.date,
			endedAt: start.date.addingTimeInterval(milliseconds / 1000),
			penalty: penalty
		)
		penalty = .none
		onEvent?(.finished(solve))
	}

	func startInspection(at moment: TimerMoment = .now) {
		guard !isActive else { return }
		phase = .inspecting(since: moment)
		cancelPress()
		inspection = InspectionStage(elapsed: 0, limit: rules().inspectionTime)
		onEvent?(.inspectionStarted)
		inspectionTimer = Task { [weak self] in
			var second = 1
			while let self, !Task.isCancelled {
				let next = moment.advanced(by: Double(second))
				try? await Task.sleep(until: next.instant, tolerance: .zero, clock: .continuous)
				guard !Task.isCancelled, isInspecting else { return }
				if !tickInspection(second, at: next) { return }
				second += 1
			}
		}
	}

	func cancel() {
		guard isActive || grip != .released else { return }
		let wasSolving = isSolving
		cancelPress()
		endInspection()
		penalty = .none
		phase = .idle
		onEvent?(.cancelled(wasSolving: wasSolving))
	}

	private func updateChrome() {
		let shows = !isActive && grip != .ready
		if shows != showsChrome { showsChrome = shows }
	}

	private func becomeReady() {
		guard grip == .holding else { return }
		grip = .ready
		onEvent?(.ready)
	}

	private func tickInspection(_ second: Int, at moment: TimerMoment) -> Bool {
		let stage = InspectionStage(elapsed: second, limit: rules().inspectionTime)
		if stage != inspection { inspection = stage }
		onEvent?(.inspectionSecond(second))
		guard stage == .dnf else { return true }
		if rules().startsAfterInspection { start(at: moment, penalty: .dnf) }
		return false
	}

	private func inspectionPenalty(at moment: TimerMoment) -> Solve.Penalty {
		guard case .inspecting(let start) = phase else { return .none }
		return InspectionStage(elapsed: Int(moment.seconds(since: start)), limit: rules().inspectionTime).penalty
	}

	private func endInspection() {
		inspectionTimer?.cancel()
		inspectionTimer = nil
		inspection = nil
	}
}
