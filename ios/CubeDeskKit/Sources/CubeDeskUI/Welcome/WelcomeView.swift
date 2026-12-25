import SwiftUI

public struct WelcomeView: View {
	private let destination: CGRect?
	private let onReveal: (WelcomeResult) -> Void
	private let onFinish: () -> Void

	@State private var director: WelcomeDirector
	@State private var isBackdropVisible = true
	@Environment(\.accessibilityReduceMotion) private var reduceMotion
	@Environment(\.accessibilityVoiceOverEnabled) private var voiceOverEnabled
	@Environment(\.scenePhase) private var scenePhase

	public init(
		account: any WelcomeAccountActions, destination: CGRect? = nil,
		onReveal: @escaping (WelcomeResult) -> Void, onFinish: @escaping () -> Void
	) {
		self.destination = destination
		self.onReveal = onReveal
		self.onFinish = onFinish
		_director = State(initialValue: WelcomeDirector(account: account))
	}

	public var body: some View {
		ZStack {
			Backdrop().opacity(isBackdropVisible ? 1 : 0)
			WelcomeScene(director: director)
			WelcomeOverlay(director: director)
				.opacity(isLeaving ? 0 : 1)
				.allowsHitTesting(!isLeaving)
		}
		.statusBarHidden(director.beat.isTiming || director.beat == .solved)
		.persistentSystemOverlays(director.beat.isTiming ? .hidden : .automatic)
		.onAppear {
			director.reduceMotion = reduceMotion
			director.waitsForContinue = voiceOverEnabled
			director.begin()
		}
		.onChange(of: reduceMotion) { director.reduceMotion = reduceMotion }
		.onChange(of: voiceOverEnabled) { director.waitsForContinue = voiceOverEnabled }
		.onChange(of: scenePhase) {
			if scenePhase != .active { director.sceneBecameInactive() }
		}
		.onChange(of: director.result) {
			if let result = director.result { leave(with: result) }
		}
	}

	private var isLeaving: Bool { director.beat == .leaving }

	private func leave(with result: WelcomeResult) {
		Task {
			try? await Task.sleep(for: .seconds(0.14))
			onReveal(result)
			withAnimation(.easeInOut(duration: 0.45)) { isBackdropVisible = false }
			let landsOnCube = result.account == .loggedIn || result.event.scramble.first?.isNumber == true
			await director.fly(to: landsOnCube ? destination : nil)
			onFinish()
		}
	}
}
