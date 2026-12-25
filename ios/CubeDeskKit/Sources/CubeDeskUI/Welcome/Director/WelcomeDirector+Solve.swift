import CubeDeskCore
import SwiftUI

extension WelcomeDirector {
	func press(at point: CGPoint) {
		guard beat.takesHold, !isHolding else { return }
		isHolding = true
		holdPoint = point
		if !isScrambled || beat == .mark { hurryPastOpening() }
		script?.cancel()
		releasedEarly = false
		show(.holding, Motion.fade)
		solveTime = nil
		haptics.holdRamp(over: WelcomeScript.holdTime)
		if !reduceMotion, let first = WelcomeScript.solution.first { stage.brace(for: first) }
		script = Task {
			guard await pause(WelcomeScript.holdTime) else { return }
			becomeReady()
		}
	}

	func release(at moment: TimerMoment) {
		guard isHolding else { return }
		isHolding = false
		switch beat {
		case .ready: startSolve(at: moment)
		case .holding: relax()
		default: break
		}
	}

	func cancelHold() {
		guard isHolding else { return }
		isHolding = false
		relax()
	}

	func runWithoutHolding() {
		press(at: CGPoint(x: canvas.width / 2, y: canvas.height))
		script?.cancel()
		script = Task {
			guard await pause(WelcomeScript.holdTime) else { return }
			becomeReady()
			guard await pause(0.5) else { return }
			release(at: .now)
		}
	}

	func stopSolve(at moment: TimerMoment = .now) {
		guard beat == .solving, let solveStart else { return }
		let time = max(moment.seconds(since: solveStart), 0)
		solveTime = time
		haptics.stop()
		script?.cancel()
		if reduceMotion {
			changeCube { [stage] in stage.resetToSolved() }
			celebrate(time)
			return
		}
		if isCubeSolved { return celebrate(time) }
		stage.rushTurns(within: WelcomeScript.rushTime)
		script = Task {
			guard await pause(Double(WelcomeScript.rushTime)) else { return }
			celebrate(time)
		}
	}

	func sceneBecameInactive() {
		stopSolve()
		cancelHold()
	}

	private func becomeReady() {
		show(.ready, .linear(duration: 0.05))
		haptics.cancelHold()
		haptics.ready()
	}

	private func relax() {
		script?.cancel()
		haptics.cancelHold()
		releasedEarly = true
		stage.relax()
		show(.invite)
	}

	private func startSolve(at moment: TimerMoment) {
		script?.cancel()
		haptics.start()
		stage.relax()
		solveStart = moment
		isCubeSolved = false
		show(.solving, .easeOut(duration: 0.12))
		if !reduceMotion {
			stage.bump(1.6)
			stage.aim(.resting, extraTurns: 1, response: 3.6)
			stage.perform(WelcomeScript.solution, durations: WelcomeScript.solutionDurations) { [weak self] in
				self?.cubeBecameSolved()
			}
		}
		if waitsForContinue {
			script = Task {
				guard await pause(3) else { return }
				stopSolve()
			}
		}
	}

	private func cubeBecameSolved() {
		withAnimation(Motion.fade) { isCubeSolved = true }
		stage.bump(1.2)
	}

	private func celebrate(_ time: Double) {
		stage.finishTurns()
		isCubeSolved = true
		show(.solved, .easeOut(duration: 0.12))
		haptics.celebrate()
		sounds.chime()
		if !reduceMotion { stage.bump(3.6) }
		AccessibilityNotification.Announcement("\(TimeFormat.string(time)) seconds. Your first personal best").post()
		guard !waitsForContinue else { return }
		script = Task {
			guard await pause(2.9) else { return }
			askForEvent()
		}
	}
}
