import CubeDeskCore
import SwiftUI

@MainActor
@Observable
final class WelcomeDirector {
	enum Slot {
		case hero, corner
	}

	private(set) var beat = WelcomeBeat.mark
	private(set) var page = WelcomeBeat.mark
	private(set) var canvas = CGSize.zero
	private(set) var heroCenter = CGPoint.zero
	private(set) var puzzleFrame = CGRect.zero
	private(set) var cubeOpacity = 1.0
	var markIsDrawn = false
	var markIsReal = false
	var releasedEarly = false
	var isCubeSolved = false
	var solveStart: TimerMoment?
	var solveTime: Double?
	var holdPoint = CGPoint.zero
	var event = EventType.defaults[0]
	var result: WelcomeResult?
	var reduceMotion = false
	var waitsForContinue = false

	@ObservationIgnored let stage = CubeStage()
	@ObservationIgnored let account: any WelcomeAccountActions
	@ObservationIgnored let haptics = Haptics.shared
	@ObservationIgnored let sounds = SoundEffects.shared
	@ObservationIgnored var script: Task<Void, Never>?
	@ObservationIgnored var isWorking = false
	@ObservationIgnored var isScrambled = false
	@ObservationIgnored var isHolding = false
	@ObservationIgnored var accountReturn = WelcomeBeat.invite
	@ObservationIgnored private var hasStarted = false
	@ObservationIgnored private var slots: [Slot: CGRect] = [:]
	@ObservationIgnored private var occupied: Slot?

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

	func show(_ next: WelcomeBeat, _ animation: Animation = Motion.smooth) {
		withAnimation(animation) {
			beat = next
			if next != .leaving { page = next }
		}
		if beat != .leaving, beat != .mark { settleIntoSlot() }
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
	func layout(canvas: CGSize) {
		self.canvas = canvas
		guard !markIsReal else { return }
		let edge = WelcomeScript.markWidth / CGFloat(2).squareRoot()
		let side = edge * CubeStage.extentPerEdge
		stage.place(
			in: CGRect(x: (canvas.width - side) / 2, y: (canvas.height - side) / 2, width: side, height: side),
			animated: false
		)
	}

	func layout(_ slot: Slot, in frame: CGRect) {
		guard frame.width > 0, frame.height > 0 else { return }
		slots[slot] = frame
		if slot == .hero { heroCenter = CGPoint(x: frame.midX, y: frame.midY) }
		if markIsReal, beat != .leaving { settleIntoSlot() }
	}

	func settleIntoSlot() {
		let slot = beat.showsForm ? Slot.corner : .hero
		guard let area = slots[slot] else { return }
		let side = slot == .hero ? min(area.width - Spacing.margin, area.height * 1.06, 400) : area.height
		let isFollowing = slot == occupied
		occupied = slot
		puzzleFrame = CGRect(x: area.midX - side / 2, y: area.midY - side / 2, width: side, height: side)
		stage.place(
			in: puzzleFrame, animated: !reduceMotion, response: isFollowing ? 0.45 : 0.62, damping: 0.88
		)
	}
}
