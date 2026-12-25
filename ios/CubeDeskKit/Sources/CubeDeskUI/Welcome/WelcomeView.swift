import CubeDeskCore
import SwiftUI

struct WelcomeView: View {
	private let time: TimePlace?
	private let onChoose: (EventType) -> Void
	private let onReveal: (WelcomeResult) -> Void
	private let onFinish: () -> Void

	@State private var director: WelcomeDirector
	@State private var hidesTimer = true
	@Environment(\.accessibilityReduceMotion) private var reduceMotion
	@Environment(\.accessibilityVoiceOverEnabled) private var voiceOverEnabled
	@Environment(\.scenePhase) private var scenePhase

	init(
		account: any WelcomeAccountActions, time: TimePlace?,
		onChoose: @escaping (EventType) -> Void, onReveal: @escaping (WelcomeResult) -> Void, onFinish: @escaping () -> Void
	) {
		self.time = time
		self.onChoose = onChoose
		self.onReveal = onReveal
		self.onFinish = onFinish
		_director = State(initialValue: WelcomeDirector(account: account))
	}

	var body: some View {
		ZStack {
			if hidesTimer { Backdrop() }
			GeometryReader { proxy in
				let layout = Self.layout(proxy, time: time)
				WelcomeScene(director: director)
					.onChange(of: layout, initial: true) { director.follow(layout) }
			}
			.ignoresSafeArea(.keyboard)
			WelcomeOverlay(director: director)
				.opacity(isLeaving ? 0 : 1)
				.allowsHitTesting(!isLeaving)
		}
		.accessibilityElement(children: .contain)
		.accessibilityAddTraits(.isModal)
		.statusBarHidden(director.beat.isTiming)
		.persistentSystemOverlays(director.beat.isTiming ? .hidden : .automatic)
		.onAppear {
			director.reduceMotion = reduceMotion
			director.waitsForContinue = voiceOverEnabled
			director.begin()
		}
		.onChange(of: reduceMotion) { director.reduceMotion = reduceMotion }
		.onChange(of: voiceOverEnabled) { director.waitsForContinue = voiceOverEnabled }
		.onChange(of: director.event) { onChoose(director.event) }
		.onChange(of: scenePhase) {
			if scenePhase != .active { director.sceneBecameInactive() }
		}
		.onChange(of: director.result) {
			if let result = director.result { leave(with: result) }
		}
	}

	private var isLeaving: Bool { director.beat == .leaving }

	private static func layout(_ proxy: GeometryProxy, time: TimePlace?) -> WelcomeLayout {
		let insets = proxy.safeAreaInsets
		let canvas = CGSize(
			width: proxy.size.width + insets.leading + insets.trailing, height: proxy.size.height + insets.top + insets.bottom
		)
		return WelcomeLayout(canvas: canvas, insets: insets, time: time)
	}

	private func leave(with result: WelcomeResult) {
		Task {
			try? await Task.sleep(for: .seconds(0.16))
			hidesTimer = false
			onReveal(result)
			await director.settleAway()
			onFinish()
		}
	}
}
