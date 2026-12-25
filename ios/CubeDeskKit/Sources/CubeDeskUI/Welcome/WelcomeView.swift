import SwiftUI

public struct WelcomeView: View {
	private let destination: CGRect?
	private let onReveal: (WelcomeResult) -> Void
	private let onFinish: (WelcomeResult) -> Void

	@State private var director: WelcomeDirector
	@State private var isBackdropVisible = true
	@State private var lastTranslation = CGSize.zero
	@Environment(\.accessibilityReduceMotion) private var reduceMotion
	@Environment(\.accessibilityVoiceOverEnabled) private var voiceOverEnabled
	@Environment(\.scenePhase) private var scenePhase

	public init(
		account: any WelcomeAccountActions,
		destination: CGRect? = nil,
		onReveal: @escaping (WelcomeResult) -> Void = { _ in },
		onFinish: @escaping (WelcomeResult) -> Void
	) {
		self.destination = destination
		self.onReveal = onReveal
		self.onFinish = onFinish
		_director = State(initialValue: WelcomeDirector(account: account))
	}

	init(director: WelcomeDirector, destination: CGRect? = nil, onReveal: @escaping (WelcomeResult) -> Void, onFinish: @escaping (WelcomeResult) -> Void) {
		self.destination = destination
		self.onReveal = onReveal
		self.onFinish = onFinish
		_director = State(initialValue: director)
	}

	public var body: some View {
		ZStack {
			scene.ignoresSafeArea()
			WelcomeOverlay(director: director)
				.opacity(director.beat == .leaving ? 0 : 1)
				.blur(radius: director.beat == .leaving && !reduceMotion ? 12 : 0)
				.allowsHitTesting(director.beat != .leaving)
		}
		.preferredColorScheme(.dark)
		.persistentSystemOverlays(director.beat == .solving ? .hidden : .automatic)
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

	private var scene: some View {
		GeometryReader { proxy in
			ZStack {
				Palette.canvas.opacity(isBackdropVisible ? 1 : 0)
				if let start = director.waveStart, director.beat != .leaving {
					SolvedWave(start: start, origin: UnitPoint(x: 0.5, y: 0.36))
						.opacity(waveOpacity)
						.transition(.opacity)
				}
				CubeStageView(stage: director.stage).opacity(director.cubeOpacity)
				MarkDrawing(isDrawn: director.markIsDrawn)
					.frame(width: WelcomeScript.markWidth, height: WelcomeScript.markWidth / Logomark.aspectRatio)
					.opacity(director.markIsReal ? 0 : 1)
			}
			.contentShape(.rect)
			.gesture(sceneGesture)
			.onChange(of: proxy.size, initial: true) { director.layout(canvas: proxy.size) }
		}
		.accessibilityHidden(true)
	}

	private var waveOpacity: Double {
		switch director.beat {
		case .solved: 1
		case .choosing: 0.7
		default: 0
		}
	}

	private var sceneGesture: some Gesture {
		DragGesture(minimumDistance: 0)
			.onChanged { drag in
				if director.beat.takesHold {
					director.press()
				} else if drag.translation != .zero {
					if lastTranslation == .zero { director.stage.beginOrbit() }
					director.stage.orbit(by: drag.translation - lastTranslation)
					lastTranslation = drag.translation
				}
			}
			.onEnded { drag in
				if lastTranslation == .zero {
					if director.beat == .solving || director.beat == .solved { director.hurry() }
					if case .account = director.beat { Keyboard.dismiss() }
				} else {
					director.stage.endOrbit(velocity: drag.velocity)
				}
				lastTranslation = .zero
				director.release()
			}
	}

	private func leave(with result: WelcomeResult) {
		Task {
			try? await Task.sleep(for: .seconds(0.12))
			onReveal(result)
			withAnimation(.easeInOut(duration: 0.55).delay(0.1)) { isBackdropVisible = false }
			let landsOnCube = result.account == .loggedIn || result.event.scramble.first?.isNumber == true
			await director.fly(to: landsOnCube ? destination : nil)
			onFinish(result)
		}
	}
}
