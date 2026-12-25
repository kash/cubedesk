import CubeDeskCore
import CubeDeskData
import CubeDeskSmartCube
import SwiftUI

@MainActor
@Observable
final class TimerModel {
	private static let smartEvents = Set(SmartPuzzle.allCases.map(\.eventType))

	let app: AppModel
	let engine = TimerEngine()
	let scramble: ScrambleModel
	let latest: LatestSolve
	let cube: SmartCubeController
	@ObservationIgnored let smartTimer: SmartTimerController
	@ObservationIgnored let touches: TouchRouter

	var keypad = TimeKeypad()
	var sheet: TimerSheet?
	var isNamingSession = false
	var showsScrambleActions = false
	var isOnScreen = false {
		didSet { if isOnScreen != oldValue { followSettings() } }
	}

	@ObservationIgnored private var smartSolve: SmartSolve?
	private(set) var context: Context

	struct Context: Equatable {
		let eventType: String
		let sessionID: String?
		let input: DeviceSettings.TimerInput
		let manualEntry: Bool

		@MainActor
		init(_ settings: SettingsStore) {
			eventType = settings.eventType
			sessionID = settings.sessionID
			input = settings.device.timerInput
			manualEntry = settings.manualEntry
		}
	}

	init(app: AppModel) {
		self.app = app
		context = Context(app.settings)
		scramble = ScrambleModel(settings: app.settings, provider: app.scrambles)
		latest = LatestSolve(library: app.library, settings: app.settings)
		cube = SmartCubeController(manager: app.smartCubes, devices: app.environment.smartDevices)
		smartTimer = SmartTimerController(manager: app.smartTimers, engine: engine)
		touches = TouchRouter(engine: engine)
		connect()
	}

	var settings: SettingsStore { app.settings }
	var library: Library { app.library }
	var event: EventType { settings.event(id: context.eventType) ?? settings.currentEvent }
	var decimals: Int { settings.timerDecimalPoints }
	var font: TimerFont { TimerFont(family: settings.device.timerFont) }

	var filter: SolveFilter { SolveFilter(eventType: context.eventType, sessionID: context.sessionID) }

	var supportsSmartCube: Bool { Self.smartEvents.contains(context.eventType) }

	var input: DeviceSettings.TimerInput {
		context.input == .smartCube && !supportsSmartCube ? .touch : context.input
	}

	var usesKeypad: Bool { context.manualEntry && input == .touch }

	var showsChrome: Bool { !engine.isActive && engine.grip != .ready && latest.celebration == nil }

	var floodGrip: TimerEngine.Grip {
		settings.inspection && !engine.isInspecting && input != .smartTimer ? .released : engine.grip
	}

	var showsSmartCancel: Bool { engine.isSolving && input != .touch }
}

extension TimerModel {
	func followSettings(keepsSolve: Bool = false) {
		if engine.isActive { return }
		let previous = context
		context = Context(settings)
		if scramble.typeID.isEmpty || previous.eventType != context.eventType || previous.sessionID != context.sessionID {
			if !keepsSolve { latest.forget() }
			scramble.load(typeID: event.scramble)
			_ = library.statistics(SolveFilter(eventType: context.eventType))
			_ = library.statistics(filter)
		}
		if context.input == .smartCube { cube.activate() } else { cube.deactivate() }
		if context.input == .smartTimer { smartTimer.activate() } else { smartTimer.deactivate() }
		followScramble()
	}

	func followScramble() {
		cube.follow(
			scramble: scramble.text,
			eventType: context.eventType,
			startsWithTurns: isOnScreen && input == .smartCube
		)
	}

	func enteredBackground() {
		touches.cancelHold()
		if engine.isInspecting { engine.cancel() }
	}

	private func connect() {
		engine.rules = { [settings] in
			TimerRules(
				freezeTime: settings.freezeTime,
				inspects: settings.inspection,
				inspectionTime: settings.inspectionDelay,
				startsAfterInspection: settings.inspectionAutoStart && settings.device.timerInput != .smartTimer
			)
		}
		engine.onEvent = { [weak self] in self?.handle($0) }
		touches.acceptsHolds = { [weak self] in
			guard let self else { return false }
			return input == .touch && !usesKeypad && sheet == nil && !isNamingSession
		}
		touches.onTouch = { [weak self] in self?.latest.endCelebration() }
		touches.onScrambleTap = { [weak self] in
			withAnimation(Motion.snappy) { self?.showsScrambleActions.toggle() }
		}
		touches.onKeypad = { [weak self] key in
			guard let self, usesKeypad, sheet == nil else { return false }
			press(key)
			return true
		}
		cube.onPuzzleChosen = { [weak self] puzzle in
			self?.settings.update { $0.eventType = puzzle.eventType }
			self?.followSettings()
		}
		cube.onLinkChanged = { [engine] isLinked in engine.stopsOnTouch = !isLinked }
		cube.onOutcome = { [weak self] in self?.handle($0) }
		smartTimer.inspects = { [settings] in settings.inspection }
		smartTimer.isShowingTime = { [weak self] in self?.latest.solve != nil }
		smartTimer.clearTime = { [weak self] in self?.latest.forget() }
	}

	private func handle(_ event: TimerEngine.Event) {
		switch event {
		case .ready:
			Haptics.shared.ready()
		case .inspectionStarted:
			settings.isTiming = true
			beginAttempt()
		case .inspectionSecond(let second):
			guard settings.playInspectionSound else { return }
			if second == 8 { SoundEffects.shared.inspection(.eightSeconds) }
			if second == 12 { SoundEffects.shared.inspection(.twelveSeconds) }
		case .started:
			settings.isTiming = true
			Haptics.shared.start()
			beginAttempt()
		case .finished(let timed):
			settings.isTiming = false
			Haptics.shared.stop()
			finish(timed)
			followSettings(keepsSolve: true)
		case .cancelled(let wasSolving):
			settings.isTiming = false
			cube.cancelSolve()
			if wasSolving, input != .smartTimer { scramble.advance() }
			followSettings()
		}
	}

	private func handle(_ outcome: SmartSolveTracker.Outcome) {
		switch outcome {
		case .started(let date, _):
			engine.start(at: TimerMoment(date: date), stopsOnTouch: false)
		case .finished(let solve):
			smartSolve = solve
			engine.finish(at: TimerMoment(date: solve.endedAt), time: solve.rawTime)
			smartSolve = nil
		case .cancelled:
			engine.cancel()
		}
	}

	private func beginAttempt() {
		sheet = nil
		showsScrambleActions = false
		latest.forget()
	}
}

extension TimerModel {
	private func finish(_ timed: TimedSolve) {
		if smartSolve == nil { cube.cancelSolve() }
		var solve = Solve(
			rawTime: timed.time,
			eventType: context.eventType,
			scramble: smartSolve?.scramble ?? scramble.text,
			sessionID: context.sessionID,
			startedAt: smartSolve?.startedAt ?? timed.startedAt,
			endedAt: smartSolve?.endedAt ?? timed.endedAt,
			isSmartCube: smartSolve != nil,
			inspectionTime: smartSolve?.inspectionTime,
			smartDeviceID: smartSolve == nil ? nil : cube.deviceID,
			smartTurnCount: smartSolve?.turnCount,
			smartTurns: smartSolve?.encodedTurns
		)
		solve.penalty = timed.penalty
		add(solve)
	}

	func press(_ key: KeypadKey) {
		switch key {
		case .digit(let digit): if keypad.text.count < 6 { keypad.press(Character("\(digit)")) }
		case .delete: keypad.deleteLast()
		case .plusTwo: keypad.plusTwo.toggle()
		case .dnf: keypad.dnf.toggle()
		case .save: saveEntry()
		}
	}

	private func saveEntry() {
		guard let entry = keypad.entry else {
			if !keypad.text.isEmpty { Haptics.shared.fail() }
			return
		}
		keypad.clear()
		let now = Date.now
		var solve = Solve(
			rawTime: entry.seconds,
			eventType: context.eventType,
			scramble: scramble.text,
			sessionID: context.sessionID,
			startedAt: now.addingTimeInterval(-entry.seconds),
			endedAt: now
		)
		solve.setFlags(dnf: entry.dnf, plusTwo: entry.plusTwo)
		Haptics.shared.stop()
		add(solve)
	}

	private func add(_ solve: Solve) {
		latest.show(solve)
		scramble.advance()
	}
}

extension TimerModel {
	func select(_ input: DeviceSettings.TimerInput) {
		if engine.isActive { engine.cancel() }
		settings.update { $0.device.timerInput = input }
		followSettings()
		switch input {
		case .touch: break
		case .smartCube: if cube.manager.phase == .disconnected { sheet = .connectCube }
		case .smartTimer: if smartTimer.manager.phase == .disconnected { sheet = .connectTimer }
		}
	}

	func createSession(named name: String) {
		library.createSession(name: name, eventType: context.eventType)
	}
}
