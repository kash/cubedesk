import SwiftUI

extension WelcomeDirector {
	func openingShot() async {
		if reduceMotion {
			withAnimation(.easeOut(duration: 0.4)) { markIsDrawn = true }
			guard await pause(0.9) else { return }
			becomeReal()
			show(.invite)
			return
		}
		withAnimation(.linear(duration: 0.95)) { markIsDrawn = true }
		guard await pause(1.1) else { return }
		becomeReal()
		guard await pause(1.05) else { return }
		stage.finishReveal()
		scramble()
		settleIntoSlot()
		guard await pause(0.5) else { return }
		show(.invite, .spring(response: 0.6, dampingFraction: 0.92))
	}

	func hurryPastOpening() {
		script?.cancel()
		script = nil
		becomeReal()
		stage.finishReveal()
		settleIntoSlot()
		scramble(quickly: true)
	}

	func scramble(quickly: Bool = false) {
		guard !isScrambled else { return }
		isScrambled = true
		stage.perform(
			WelcomeScript.scramble,
			durations: quickly ? WelcomeScript.quickScrambleDurations : WelcomeScript.scrambleDurations
		)
		if reduceMotion {
			stage.finishTurns()
		} else {
			stage.aim(.resting, extraTurns: quickly ? 0 : 1, response: 1.9)
		}
	}

	func turnLanded() {
		switch beat {
		case .mark, .invite:
			sounds.turn(volume: 0.22, pitch: 0.94)
			haptics.turnTick(strength: 0.25)
		case .solving, .solved:
			sounds.turn(volume: 0.6)
			haptics.turnTick(strength: 0.55)
		default:
			sounds.turn(volume: 0.1)
		}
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
		stage.isDrifting = true
		stage.openPerspective()
		stage.aim(.resting, response: 2)
	}
}
