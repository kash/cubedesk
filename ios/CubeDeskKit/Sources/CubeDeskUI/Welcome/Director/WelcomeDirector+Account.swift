import SwiftUI

extension WelcomeDirector: AccountFlow {
	func goToLogIn() {
		accountReturn = beat == .choosing ? .choosing : .invite
		if beat == .mark || !isScrambled { hurryPastOpening() }
		cancelHold()
		script?.cancel()
		openStep(.logIn)
	}

	func openStep(_ step: AccountStep) {
		show(.account(step))
	}

	func goBack() {
		Keyboard.dismiss()
		stage.aim(.resting)
		switch beat {
		case .account(.resetEmail), .account(.resetCode), .account(.resetPassword): openStep(.logIn)
		case .account(.options): show(.choosing)
		case .account: show(accountReturn)
		default: break
		}
	}

	func waitForPanel() async -> Bool {
		guard !waitsForContinue else { return false }
		return await pause(0.35)
	}

	func lookAtField(_ index: Int) {
		guard !reduceMotion else { return }
		stage.aim(CubeAngle(yawDegrees: -48 + Float(index) * 14, pitchDegrees: 24 - Float(index) * 4), response: 0.7)
	}

	func attempt(_ action: (any WelcomeAccountActions) async throws -> Void) async -> WelcomeAccountError? {
		startWorking()
		do {
			try await action(account)
			stopWorking()
			return nil
		} catch {
			stopWorking()
			haptics.fail()
			if !reduceMotion { stage.shakeHead() }
			return error as? WelcomeAccountError ?? WelcomeAccountError(error.localizedDescription)
		}
	}

	func continueAsGuest() async {
		if await attempt({ try await $0.continueAsGuest() }) == nil { finish(.guest) }
	}

	func finish(_ kind: WelcomeResult.Account) {
		guard result == nil else { return }
		script?.cancel()
		result = WelcomeResult(event: event, account: kind)
		if kind != .guest { haptics.succeed() }
		show(.leaving, .easeOut(duration: 0.2))
	}

	func fly(to destination: CGRect?) async {
		stage.isDrifting = false
		let target = destination ?? CGRect(x: heroCenter.x - 1, y: heroCenter.y - 1, width: 2, height: 2)
		changeCube { [self] in
			stage.aim(
				.resting, extraTurns: reduceMotion || destination == nil ? 0 : 1, response: 0.85, animated: !reduceMotion
			)
			stage.place(in: target, animated: !reduceMotion, response: 0.6, damping: 0.9)
		}
		_ = await pause(reduceMotion ? 0.6 : 1.05)
		sounds.rest()
	}
}

extension WelcomeDirector {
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
}
