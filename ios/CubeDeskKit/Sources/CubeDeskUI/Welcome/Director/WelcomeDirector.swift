import CubeDeskCore
import SwiftUI

@MainActor
@Observable
final class WelcomeDirector {
	private(set) var beat = WelcomeBeat.mark
	private(set) var page = WelcomeBeat.mark
	private(set) var layout = WelcomeLayout()
	var cubeOpacity = 1.0
	var markIsDrawn = false
	var markIsReal = false
	var releasedEarly = false
	var isCubeSolved = false
	var solveStart: TimerMoment?
	var solveTime: Double?
	var event = EventType.defaults[0]
	var result: WelcomeResult?
	var reduceMotion = false
	var waitsForContinue = false

	@ObservationIgnored private(set) lazy var stage = {
		let stage = CubeStage()
		stage.prepareLogomark()
		return stage
	}()
	@ObservationIgnored let account: any WelcomeAccountActions
	@ObservationIgnored let haptics = Haptics.shared
	@ObservationIgnored let sounds = SoundEffects.shared
	@ObservationIgnored var script: Task<Void, Never>?
	@ObservationIgnored var isWorking = false
	@ObservationIgnored var isScrambled = false
	@ObservationIgnored var isHolding = false
	@ObservationIgnored var accountReturn = WelcomeBeat.invite
	@ObservationIgnored private var hasStarted = false

	init(account: any WelcomeAccountActions) {
		self.account = account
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

	func show(_ next: WelcomeBeat, _ animation: Animation = Motion.smooth) {
		withAnimation(animation) {
			beat = next
			if next != .leaving { page = next }
		}
		if beat != .leaving, beat != .mark { placeCube() }
	}

	func pause(_ seconds: Double) async -> Bool {
		try? await Task.sleep(for: .seconds(seconds))
		return !Task.isCancelled
	}

	func changeCube(_ change: @escaping @MainActor () -> Void) {
		guard reduceMotion else { return change() }
		withAnimation(.easeOut(duration: 0.16)) {
			cubeOpacity = 0
		} completion: {
			change()
			withAnimation(.easeIn(duration: 0.24)) { self.cubeOpacity = 1 }
		}
	}
}

extension WelcomeDirector {
	var puzzleFrame: CGRect { beat.showsForm ? layout.formCube : layout.hero }

	func follow(_ layout: WelcomeLayout) {
		guard layout != self.layout else { return }
		withAnimation(markIsReal ? Motion.smooth : nil) { self.layout = layout }
		if !markIsReal {
			stage.place(in: layout.mark, animated: false)
		} else if beat != .leaving {
			placeCube()
		}
	}

	func placeCube() {
		stage.place(in: puzzleFrame, animated: !reduceMotion, response: 0.6, damping: 0.9)
	}
}
