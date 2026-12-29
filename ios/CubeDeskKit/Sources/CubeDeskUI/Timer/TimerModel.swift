import CubeDeskCore
import CubeDeskData
import CubeDeskSmartCube
import SwiftUI

extension EventType {
	var supportsSmartCube: Bool { SmartPuzzle(rawValue: id) != nil }
}

@MainActor
@Observable
final class TimerModel {
	private static let graceAfterSolve = Duration.milliseconds(400)

	let app: AppModel
	let engine = TimerEngine()
	let scramble: ScrambleModel
	private let timerLatest: LatestSolve
	private(set) var practice: PracticeSession?
	var showsPlay = false
	var ranked: RankedSession?
	var latest: LatestSolve { practice?.latest ?? timerLatest }
	private var savedKeypad = TimeKeypad()
	let cube: SmartCubeController
	@ObservationIgnored let smartTimer: SmartTimerController
	@ObservationIgnored private(set) lazy var touches = makeTouchRouter()

	var keypad = TimeKeypad()
	var sheet: TimerSheet?
	private(set) var pressingScramble = false
	private(set) var swipePreview: TimerSwipe?
	private(set) var swipeMessage: String?
	@ObservationIgnored private var messageTimer: Task<Void, Never>?
	private(set) var hasCopiedScramble = false
	private(set) var scrambleSlide: CGFloat = 0
	var isOnScreen = false {
		didSet { if isOnScreen != oldValue { followSettings() } }
	}

	@ObservationIgnored private var smartSolve: SmartSolve?
	@ObservationIgnored private var copies = 0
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

	init(app: AppModel, scramble: ScrambleModel? = nil) {
		self.app = app
		context = Context(app.settings)
		self.scramble = scramble ?? ScrambleModel(provider: app.scrambles)
		timerLatest = LatestSolve(app: app)
		cube = SmartCubeController(manager: app.smartCubes, devices: app.environment.smartDevices)
		smartTimer = SmartTimerController(manager: app.smartTimers, engine: engine)
		connect()
		if self.scramble.typeID == event.scramble { prepareStatistics() }
	}

	var settings: SettingsStore { app.settings }
	var library: Library { app.library }
	var event: EventType { settings.event(id: context.eventType) ?? settings.currentEvent }
	var decimals: Int { settings.timerDecimalPoints }
	var font: TimerFont { TimerFont(family: settings.device.timerFont) }

	var filter: SolveFilter { SolveFilter(eventType: context.eventType, sessionID: context.sessionID) }

	var supportsSmartCube: Bool { event.supportsSmartCube }

	var input: DeviceSettings.TimerInput {
		if ranked != nil {
			if context.input == .smartTimer && app.smartTimers.phase == .connected { return .smartTimer }
			if context.input == .smartCube && cube.isConnected && cube.puzzle == .cube3x3 { return .smartCube }
			return .touch
		}
		if let practice {
			if context.input == .smartTimer && app.smartTimers.phase == .connected { return .smartTimer }
			if practice.tracksTurns && cube.isConnected && cube.puzzle.eventType == practice.set.eventType { return .smartCube }
			return .touch
		}
		return context.input == .smartCube && !supportsSmartCube ? .touch : context.input
	}

	var usesKeypad: Bool { ranked == nil && (practice?.manualEntry ?? context.manualEntry) && input == .touch }

	var showsChrome: Bool { engine.showsChrome }

	var showsCancel: Bool { engine.isInspecting || (engine.isSolving && input != .touch) }
}

extension TimerModel {
	func startPractice(_ session: PracticeSession) {
		guard practice == nil else { return }
		engine.cancel()
		clearSwipeMessage()
		hasCopiedScramble = false
		savedKeypad = keypad
		keypad.clear()
		practice = session
		followScramble()
	}

	func endPractice() {
		guard let session = practice else { return }
		engine.cancel()
		session.touches.cancelHold()
		clearSwipeMessage()
		hasCopiedScramble = false
		practice = nil
		keypad = savedKeypad
		followSettings()
	}

	func followSettings(keepsSolve: Bool = false) {
		if engine.isActive || practice != nil || ranked != nil { return }
		let previous = context
		context = Context(settings)
		if context != previous {
			touches.cancelHold()
			clearSwipeMessage()
		}
		let isNewEvent = scramble.typeID != event.scramble || previous.eventType != context.eventType
		if isNewEvent || previous.sessionID != context.sessionID {
			if !keepsSolve { latest.forget() }
			if isNewEvent { scramble.load(typeID: event.scramble) }
			prepareStatistics()
		}
		if context.input == .smartCube { cube.activate() } else { cube.deactivate() }
		if context.input == .smartTimer { smartTimer.activate() } else { smartTimer.deactivate() }
		followScramble()
	}

	private func prepareStatistics() {
		let averages = Set(settings.quickStatBlocks.map(\.averageCount).filter { $0 >= 3 })
		_ = library.statistics(SolveFilter(eventType: context.eventType), averages: averages)
		_ = library.statistics(filter, averages: averages)
	}

	func followScramble() {
		if let ranked {
			cube.follow(
				scramble: ranked.scramble, eventType: "333",
				startsWithTurns: input == .smartCube && (ranked.canStart || engine.isSolving)
			)
			return
		}
		cube.follow(
			scramble: practice?.scramble ?? scramble.text,
			eventType: practice?.set.eventType ?? context.eventType,
			startsWithTurns: !showsPlay && (practice.map { !$0.isPresenting } ?? isOnScreen) && input == .smartCube
		)
	}

	func enteredBackground() {
		if engine.isInspecting { engine.cancel() }
	}

	func makeTouchRouter() -> TouchRouter {
		let touches = TouchRouter(engine: engine)
		touches.acceptsHolds = { [weak self] in
			guard let self else { return false }
			if let ranked { return ranked.canStart && input == .touch && !app.ignoresTaps }
			if showsPlay { return false }
			return input == .touch && !usesKeypad && sheet == nil && practice?.isPresenting != true
		}
		touches.acceptsTaps = { [weak self] in
			guard let self else { return false }
			return canUseShortcuts && !app.ignoresTaps
		}
		touches.onScramblePress = { [weak self] in self?.pressingScramble = $0 }
		touches.onCopyScramble = { [weak self] in self?.copyScramble() }
		touches.onDrag = { [weak self] in self?.previewSwipe($0) }
		touches.onSwipe = { [weak self] in self?.perform($0) }
		touches.onKeypad = { [weak self] key in
			guard let self, usesKeypad, sheet == nil else { return false }
			press(key)
			return true
		}
		return touches
	}

	private func connect() {
		engine.rules = { [settings] in
			TimerRules(
				inspects: settings.inspection,
				inspectionTime: settings.inspectionDelay,
				startsAfterInspection: settings.inspectionAutoStart && settings.device.timerInput != .smartTimer
			)
		}
		engine.onEvent = { [weak self] in self?.handle($0) }
		cube.onPuzzleChosen = { [weak self] puzzle in
			self?.settings.update { $0.eventType = puzzle.eventType }
			self?.followSettings()
		}
		cube.onLinkChanged = { [engine] isLinked in engine.stopsOnTouch = !isLinked }
		cube.onOutcome = { [weak self] in self?.handle($0) }
		smartTimer.acceptsEvents = { [weak self] in
			guard let self else { return false }
			if showsPlay { return engine.isActive || ranked?.canStart == true }
			return engine.isActive || (practice.map { !$0.isPresenting } ?? (app.tab != .trainer))
		}
		smartTimer.inspects = { [settings] in settings.inspection }
		smartTimer.isShowingTime = { [weak self] in self?.ranked == nil && self?.latest.solve != nil }
		smartTimer.clearTime = { [weak self] in
			if self?.ranked == nil { self?.latest.forget() }
		}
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
			if case .solving(let start) = engine.phase { ranked?.started(at: start.date) }
			Haptics.shared.start()
			beginAttempt()
		case .finished(let timed):
			settings.isTiming = false
			ignoreTapsBriefly()
			Haptics.shared.stop()
			finish(timed)
			followSettings(keepsSolve: true)
		case .cancelled(let wasSolving):
			settings.isTiming = false
			cube.cancelSolve()
			if wasSolving, input != .smartTimer, practice == nil, ranked == nil { scramble.advance() }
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
		if let ranked {
			ranked.touches.cancelHold()
			return
		}
		(practice?.touches ?? touches).cancelHold()
		clearSwipeMessage()
		sheet = nil
		latest.forget()
	}
}

extension TimerModel {
	private func finish(_ timed: TimedSolve) {
		if smartSolve == nil { cube.cancelSolve() }
		var solve = Solve(
			rawTime: timed.time,
			eventType: ranked == nil ? context.eventType : "333",
			scramble: ranked?.scramble ?? smartSolve?.scramble ?? practice?.scramble ?? scramble.text,
			sessionID: ranked == nil ? context.sessionID : nil,
			startedAt: smartSolve?.startedAt ?? timed.startedAt,
			endedAt: smartSolve?.endedAt ?? timed.endedAt,
			isSmartCube: smartSolve != nil,
			inspectionTime: smartSolve?.inspectionTime,
			smartDeviceID: smartSolve == nil ? nil : cube.deviceID,
			smartTurnCount: smartSolve?.turnCount,
			smartTurns: smartSolve?.encodedTurns
		)
		solve.penalty = timed.penalty
		if let ranked {
			ranked.finish(solve)
			return
		}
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
			scramble: practice?.scramble ?? scramble.text,
			sessionID: context.sessionID,
			startedAt: now.addingTimeInterval(-entry.seconds),
			endedAt: now
		)
		solve.setFlags(dnf: entry.dnf, plusTwo: entry.plusTwo)
		Haptics.shared.stop()
		add(solve)
	}

	private func add(_ solve: Solve) {
		if let practice {
			practice.record(solve)
			followScramble()
			return
		}
		latest.show(solve)
		scramble.advance()
	}
}

extension TimerModel {
	var canUseShortcuts: Bool {
		!showsPlay && (practice.map { !$0.isPresenting } ?? isOnScreen) && showsChrome && sheet == nil
			&& latest.solveToDelete == nil && app.accountStep == nil
	}

	private var hasPrevious: Bool { practice?.hasPrevious ?? scramble.hasPrevious }
	private var canAdvance: Bool { practice != nil || scramble.generatesScrambles }

	private func previewSwipe(_ drag: CGSize) {
		let action = TimerSwipe(drag)
		if action != swipePreview {
			if action == .delete { Haptics.shared.select() }
			swipePreview = action
		}
		if drag == .zero {
			withAnimation(Motion.snappy) { scrambleSlide = 0 }
		} else if abs(drag.width) > 2 * abs(drag.height) {
			let available = drag.width < 0 ? hasPrevious : canAdvance
			scrambleSlide = drag.width * (available ? 1 : 0.2)
		} else {
			scrambleSlide = 0
		}
	}

	func perform(_ swipe: TimerSwipe) {
		guard canUseShortcuts, engine.grip == .released else { return }
		clearSwipeMessage()
		switch swipe {
		case .previous, .next:
			guard canAdvance else { return showSwipeMessage("No scramble") }
			if swipe == .previous && !hasPrevious { return showSwipeMessage("No previous scramble") }
			Haptics.shared.select()
			if let practice {
				if swipe == .previous { practice.goBack() } else { practice.advance() }
			} else if swipe == .previous {
				scramble.goBack()
			} else {
				scramble.advance()
			}
		case .plusTwo, .dnf, .clear, .delete:
			guard let solve = shortcutSolve else { return showSwipeMessage("No solve to edit") }
			if swipe == .delete {
				let hidden = latest.solve == nil || settings.zeroOutTimeAfterSolve || usesKeypad
				latest.requestDelete(solve, confirm: hidden)
			} else if let penalty = swipe.penalty {
				latest.setPenalty(penalty, on: solve)
				let raw = TimeFormat.string(solve.rawTime, decimals: decimals)
				showSwipeMessage(swipe.feedback(rawTime: raw))
			}
		}
	}

	private var shortcutSolve: Solve? {
		let filter = practice?.filter ?? self.filter
		if let solve = latest.solve { return filter.matches(solve) ? solve : nil }
		guard !app.undo.isOffered else { return nil }
		return library.solves(filter).first
	}

	private func clearSwipeMessage() {
		messageTimer?.cancel()
		swipeMessage = nil
	}

	private func showSwipeMessage(_ message: String) {
		swipeMessage = message
		AccessibilityNotification.Announcement(message).post()
		messageTimer = Task { [weak self] in
			try? await Task.sleep(for: .seconds(1.5))
			if !Task.isCancelled { self?.swipeMessage = nil }
		}
	}

	private func ignoreTapsBriefly() {
		app.ignoresTaps = true
		Task {
			try? await Task.sleep(for: Self.graceAfterSolve)
			app.ignoresTaps = false
		}
	}

	func copyScramble() {
		let text = practice?.scramble ?? scramble.text
		guard canUseShortcuts, !text.isEmpty else { return }
		Haptics.shared.select()
		UIPasteboard.general.string = text
		copies += 1
		let copy = copies
		withAnimation(Motion.snappy) {
			latest.dismissRecord()
			hasCopiedScramble = true
		}
		Task {
			try? await Task.sleep(for: .seconds(1.4))
			if copy == copies { withAnimation(Motion.fade) { hasCopiedScramble = false } }
		}
	}

	func select(_ input: DeviceSettings.TimerInput) {
		if engine.isActive { engine.cancel() }
		settings.update { $0.device.timerInput = input }
		followSettings()
		connectIfNeeded()
	}

	func connectIfNeeded() {
		switch input {
		case .touch: break
		case .smartCube: if cube.manager.phase == .disconnected { sheet = .connectCube }
		case .smartTimer: if smartTimer.manager.phase == .disconnected { sheet = .connectTimer }
		}
	}

	func setFocusMode(_ isOn: Bool, after delay: Duration = .zero) {
		Task {
			if delay > .zero { try? await Task.sleep(for: delay) }
			Haptics.shared.select()
			withAnimation(Motion.focus) { settings.update { $0.focusMode = isOn } }
		}
	}
}
