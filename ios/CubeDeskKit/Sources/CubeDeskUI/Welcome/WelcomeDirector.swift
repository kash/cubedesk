import CubeDeskCore
import SwiftUI

@MainActor
@Observable
final class WelcomeDirector {
	private(set) var beat = WelcomeBeat.mark
	private(set) var panelBeat = WelcomeBeat.mark
	private(set) var cubeOpacity = 1.0
	private(set) var markIsDrawn = false
	private(set) var markIsReal = false
	private(set) var releasedEarly = false
	private(set) var solveStart: ContinuousClock.Instant?
	private(set) var solveTime: Duration?
	private(set) var waveStart: Date?
	private(set) var event = EventType.defaults[0]
	private(set) var result: WelcomeResult?
	var reduceMotion = false
	var waitsForContinue = false

	@ObservationIgnored let stage = CubeStage()
	@ObservationIgnored private let account: any WelcomeAccountActions
	@ObservationIgnored private let haptics = Haptics.shared
	@ObservationIgnored private let sounds = SoundEffects.shared
	@ObservationIgnored private var script: Task<Void, Never>?
	@ObservationIgnored private var isWorking = false
	@ObservationIgnored private var isScrambled = false
	@ObservationIgnored private var hasStarted = false
	@ObservationIgnored private var isHolding = false
	@ObservationIgnored private var slot: CGRect?
	@ObservationIgnored private var canvas = CGSize.zero
	@ObservationIgnored private var accountReturn = WelcomeBeat.invite

	init(account: any WelcomeAccountActions) {
		self.account = account
		stage.prepareLogomark()
	}

	func begin() {
		guard !hasStarted else { return }
		hasStarted = true
		haptics.prepare()
		sounds.prepare()
		stage.onTurnLanded = { [weak self] _ in self?.turnLanded() }
		stage.whenSteady { [weak self] in
			guard let self, beat == .mark, script == nil else { return }
			script = Task { await self.openingShot() }
		}
	}

	func layout(canvas: CGSize) {
		self.canvas = canvas
		guard beat == .mark, !markIsReal else { return }
		let edge = WelcomeScript.markWidth / CGFloat(2).squareRoot()
		let side = edge * CubeStage.extentPerEdge
		stage.place(
			in: CGRect(x: (canvas.width - side) / 2, y: (canvas.height - side) / 2, width: side, height: side),
			animated: false
		)
	}

	func layout(slot: CGRect) {
		self.slot = slot
		guard beat != .leaving, beat != .mark || markIsReal else { return }
		settleIntoSlot()
	}

	private func settleIntoSlot() {
		guard let slot, slot.width > 0, slot.height > 0 else { return }
		let side = min(slot.width * 0.84, slot.height, 330)
		let frame = CGRect(x: slot.midX - side / 2, y: slot.midY - side / 2, width: side, height: side)
		stage.place(in: frame, animated: !reduceMotion, response: 0.75, damping: 0.88)
	}

	private func show(_ next: WelcomeBeat, _ animation: Animation = Motion.smooth) {
		withAnimation(animation) {
			beat = next
			if next != .leaving { panelBeat = next }
		}
	}

	private func changeCube(_ change: @escaping @MainActor () -> Void) {
		guard reduceMotion else { return change() }
		withAnimation(.easeOut(duration: 0.16)) {
			cubeOpacity = 0
		} completion: {
			change()
			withAnimation(.easeIn(duration: 0.24)) { self.cubeOpacity = 1 }
		}
	}

	private func pause(_ seconds: Double) async -> Bool {
		try? await Task.sleep(for: .seconds(seconds))
		return !Task.isCancelled
	}
}

extension WelcomeDirector {
	private func openingShot() async {
		if reduceMotion {
			withAnimation(.easeOut(duration: 0.4)) { markIsDrawn = true }
			guard await pause(0.9) else { return }
			becomeReal()
			show(.invite)
			return
		}
		withAnimation(.linear(duration: 1.05)) { markIsDrawn = true }
		guard await pause(1.25) else { return }
		becomeReal()
		guard await pause(1.3) else { return }
		stage.finishReveal()
		settleIntoSlot()
		scramble()
		guard await pause(0.8) else { return }
		show(.invite, Motion.gentle)
	}

	private func becomeReal() {
		guard !markIsReal else { return }
		markIsDrawn = true
		withAnimation(.easeInOut(duration: 0.3)) { markIsReal = true }
		if reduceMotion {
			changeCube { [self] in
				stage.finishReveal()
				stage.aim(.resting, animated: false)
				settleIntoSlot()
				scramble()
			}
			return
		}
		stage.revealFromLogomark()
		stage.setGlow(SIMD3(1, 1, 1), intensity: 0.13, radius: 1.1)
		stage.isDrifting = true
		stage.openPerspective()
		stage.aim(.resting, response: 2.2)
	}

	private func scramble(quickly: Bool = false) {
		guard !isScrambled else { return }
		isScrambled = true
		stage.perform(
			WelcomeScript.scramble,
			durations: quickly ? WelcomeScript.quickScrambleDurations : WelcomeScript.scrambleDurations
		)
		if reduceMotion {
			stage.finishTurns()
		} else {
			stage.aim(.resting, extraTurns: 1, response: 2.6)
		}
	}

	private func hurryPastOpening() {
		script?.cancel()
		script = nil
		becomeReal()
		stage.finishReveal()
		settleIntoSlot()
		scramble(quickly: true)
	}

	private func turnLanded() {
		switch beat {
		case .mark, .invite:
			sounds.turn(volume: 0.22, pitch: 0.94)
			haptics.turnTick(strength: 0.25)
		case .solving:
			sounds.turn(volume: 0.6)
			haptics.turnTick(strength: 0.55)
		default:
			sounds.turn(volume: 0.1)
		}
	}
}

extension WelcomeDirector {
	func press() {
		guard beat.takesHold, !isHolding else { return }
		isHolding = true
		if !isScrambled || beat == .mark { hurryPastOpening() }
		script?.cancel()
		releasedEarly = false
		show(.holding, Motion.snappy)
		solveTime = nil
		haptics.holdRamp(over: WelcomeScript.holdDuration)
		stage.setCharge(0.6)
		stage.setGlow(Self.amber, intensity: 0.5, radius: 0.82)
		script = Task {
			guard await pause(WelcomeScript.holdDuration) else { return }
			becomeReady()
		}
	}

	func release() {
		guard isHolding else { return }
		isHolding = false
		switch beat {
		case .ready: startSolve()
		case .holding: relax()
		default: break
		}
	}

	func runWithoutHolding() {
		press()
		script?.cancel()
		script = Task {
			guard await pause(WelcomeScript.holdDuration) else { return }
			becomeReady()
			guard await pause(0.5) else { return }
			release()
		}
	}

	private func becomeReady() {
		show(.ready, .easeOut(duration: 0.12))
		haptics.cancelHold()
		haptics.ready()
		stage.setCharge(1)
		stage.setGlow(Self.green, intensity: 0.62, radius: 0.95)
	}

	private func relax() {
		script?.cancel()
		haptics.cancelHold()
		releasedEarly = true
		stage.setCharge(0)
		stage.setGlow(SIMD3(1, 1, 1), intensity: 0.13, radius: 1.1)
		show(.invite)
	}

	private func startSolve() {
		script?.cancel()
		haptics.start()
		stage.setCharge(0)
		stage.bump(2.2)
		stage.setGlow(SIMD3(1, 1, 1), intensity: 0.1, radius: 1.1)
		solveStart = .now
		show(.solving, .easeOut(duration: 0.12))
		if reduceMotion {
			script = Task {
				guard await pause(1.6) else { return }
				lockSolve()
			}
			return
		}
		stage.aim(.resting, extraTurns: 1, response: 3.4)
		stage.perform(WelcomeScript.solution, durations: WelcomeScript.solutionDurations) { [weak self] in
			self?.lockSolve()
		}
	}

	private func lockSolve() {
		guard beat == .solving, let solveStart else { return }
		solveTime = solveStart.duration(to: .now)
		changeCube { [stage] in stage.resetToSolved() }
		haptics.stop()
		haptics.celebrate()
		sounds.chime()
		waveStart = .now
		show(.solved, .easeOut(duration: 0.15))
		if !reduceMotion { stage.bump(3.4) }
		stage.setGlow(SIMD3(1, 1, 1), intensity: 0.1, radius: 1.1)
		announceSolve()
		script = Task {
			guard await pause(0.5) else { return }
			stage.setGlow(SIMD3(1, 1, 1), intensity: 0.12, radius: 1.15)
			guard !waitsForContinue, await pause(2.3) else { return }
			askForEvent()
		}
	}

	private func announceSolve() {
		guard let solveTime else { return }
		AccessibilityNotification.Announcement("Solved in \(solveTime.timerText) seconds").post()
	}

	func hurry() {
		switch beat {
		case .solving: finishSolveNow()
		case .solved: askForEvent()
		default: break
		}
	}

	func finishSolveNow() {
		guard beat == .solving else { return }
		if reduceMotion { lockSolve() } else { stage.finishTurns() }
	}

	func sceneBecameInactive() {
		finishSolveNow()
		if isHolding {
			isHolding = false
			relax()
		}
	}
}

extension WelcomeDirector {
	func askForEvent() {
		guard beat == .solved else { return }
		script?.cancel()
		show(.choosing)
		stage.aim(.resting)
	}

	func choose(_ event: EventType) {
		guard event != self.event else { return }
		self.event = event
		haptics.select()
		let size = Self.cubeSize(for: event)
		if size != stage.size {
			changeCube { [self] in stage.setSize(size, animated: !reduceMotion) }
			sounds.turn(volume: 0.35, pitch: 1.12 - 0.05 * Float(size - 2))
		}
	}

	func confirmEvent() {
		accountReturn = .account(.options)
		show(.account(.options))
		stage.aim(CubeAngle(yawDegrees: -45, pitchDegrees: 24), extraTurns: reduceMotion ? 0 : 1, response: 1.8)
	}

	static func cubeSize(for event: EventType) -> Int {
		guard let digit = event.scramble.first?.wholeNumberValue, (2...7).contains(digit) else { return 3 }
		return digit
	}

	static let cubeEvents = ["222", "333", "444", "555", "666", "777"].compactMap(EventType.builtIn(id:))
	static let otherEvents = ["333oh", "333bl", "pyram", "skewb", "minx", "sq1", "clock", "222oh", "333mirror", "other"]
		.compactMap(EventType.builtIn(id:))

	static let amber = CubePalette.components(CubePalette.standard.left)
	static let green = CubePalette.components(CubePalette.standard.front)
}

extension WelcomeDirector {
	func goToLogIn() {
		switch beat {
		case .account: break
		case .choosing: accountReturn = .choosing
		default: accountReturn = .invite
		}
		if beat == .mark || !isScrambled { hurryPastOpening() }
		if isHolding {
			isHolding = false
			relax()
		}
		script?.cancel()
		if beat == .solving { finishSolveNow() }
		script?.cancel()
		openStep(.logIn)
	}

	func openStep(_ step: AccountStep) {
		show(.account(step))
	}

	func goBack() {
		stage.aim(.resting)
		switch beat {
		case .account(.resetEmail), .account(.resetCode), .account(.resetPassword): openStep(.logIn)
		case .account(.options): show(.choosing)
		case .account:
			show(accountReturn)
			if accountReturn == .invite, !isScrambled { scramble(quickly: true) }
		default: break
		}
	}

	func waitForPanel() async -> Bool {
		guard !waitsForContinue else { return false }
		return await pause(0.45)
	}

	func lookAtField(_ index: Int) {
		guard !reduceMotion else { return }
		stage.aim(CubeAngle(yawDegrees: -45 + Float(index) * 16, pitchDegrees: 20 - Float(index) * 5), response: 0.8)
	}

	func attempt(_ action: (any WelcomeAccountActions) async throws -> Void) async -> WelcomeAccountError? {
		startWorking()
		do {
			try await action(account)
			stopWorking()
			return nil
		} catch let error as WelcomeAccountError {
			failWorking()
			return error
		} catch {
			failWorking()
			return WelcomeAccountError(error.localizedDescription)
		}
	}

	func continueAsGuest() async {
		if await attempt({ try await $0.continueAsGuest() }) == nil { finish(.guest) }
	}

	private func startWorking() {
		guard !reduceMotion, !isWorking else { return }
		isWorking = true
		stage.perform(busyTurns, durations: busyTurns.map { _ in 0.19 })
	}

	private func stopWorking() {
		guard isWorking else { return }
		isWorking = false
		let cycle = WelcomeScript.fidget.count * 6
		let done = (busyTurns.count - stage.dropPendingTurns()) % cycle
		let forward = busyTurns[done..<cycle].map(\.self)
		let backward = busyTurns[..<done].reversed().map(\.inverse)
		let unwind = forward.count < backward.count ? forward : backward
		stage.perform(unwind, durations: unwind.map { _ in 0.05 })
	}

	private var busyTurns: [LayerTurn] {
		let last = stage.size - 1
		let round = WelcomeScript.fidget.map {
			LayerTurn(axis: $0.axis, layers: last...last, quarterTurns: $0.quarterTurns)
		}
		return (0..<60).flatMap { _ in round }
	}

	private func failWorking() {
		stopWorking()
		haptics.fail()
		if !reduceMotion { stage.shakeHead() }
	}
}

extension WelcomeDirector {
	func finish(_ kind: WelcomeResult.Account) {
		guard result == nil else { return }
		script?.cancel()
		result = WelcomeResult(event: event, account: kind)
		if kind != .guest { haptics.succeed() }
		show(.leaving, .easeInOut(duration: 0.4))
	}

	func fly(to destination: CGRect?) async {
		stage.isDrifting = false
		stage.setGlow(SIMD3(1, 1, 1), intensity: 0, radius: 1)
		let target = destination ?? CGRect(x: canvas.width / 2 - 1, y: canvas.height * 0.38, width: 2, height: 2)
		changeCube { [self] in
			stage.aim(.resting, extraTurns: reduceMotion || destination == nil ? 0 : 1, response: 0.95, animated: !reduceMotion)
			stage.place(in: target, animated: !reduceMotion, response: 0.62, damping: 0.86)
		}
		_ = await pause(reduceMotion ? 0.6 : 1.15)
		sounds.rest()
	}
}
