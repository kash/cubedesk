import CubeDeskCore
import SwiftUI

public struct RootView: View {
	private enum Destination {
		case loading, welcome, timer(TimerModel)
	}

	@State private var model: AppModel
	@State private var destination = Destination.loading
	@State private var isRevealing = false
	@State private var preview = CGRect.zero
	@State private var screen = CGRect.zero
	@AppStorage("hasSeenWelcome") private var hasSeenWelcome = false
	@Environment(\.accessibilityReduceMotion) private var reduceMotion
	private let skipsWelcome: Bool

	public init(model: AppModel, skipsWelcome: Bool = false) {
		_model = State(initialValue: model)
		self.skipsWelcome = skipsWelcome
		TimerFont.registerInBackground(startingWith: TimerFont(family: model.settings.device.timerFont))
		TabIcon.renderInBackground()
	}

	public var body: some View {
		ZStack {
			Palette.canvas.ignoresSafeArea()
			switch destination {
			case .loading:
				if let error = model.startError {
					StartFailure(message: error) { await model.start() }
				}
			case .welcome:
				WelcomeView(model: model, finish: reveal)
					.transition(.opacity)
			case .timer(let timer):
				MainTabs(timer: timer, isVisible: !isRevealing)
					.allowsHitTesting(!isRevealing)
					.transition(entrance)
			}
		}
		.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { screen = $0 }
		.onChange(of: model.isReady, initial: true) {
			guard model.isReady, case .loading = destination else { return }
			let skip = skipsWelcome || hasSeenWelcome || !model.account.isGuest
			destination = skip ? .timer(TimerModel(app: model)) : .welcome
		}
		.animation(model.startError == nil ? .easeOut(duration: 0.2) : nil, value: model.startError)
		.background { OrientationFollower(staysPortrait: staysPortrait) }
		.environment(model)
		.preferredColorScheme(.dark)
		.task { await model.start() }
	}

	private var staysPortrait: Bool {
		if case .timer = destination { return isRevealing }
		return true
	}

	private var entrance: AnyTransition {
		guard !reduceMotion, !preview.isEmpty, !screen.isEmpty else { return .opacity }
		let scale = min(preview.width / screen.width, preview.height / screen.height)
		return AnyTransition.scale(scale: scale)
			.combined(with: .offset(x: preview.midX - screen.midX, y: preview.midY - screen.midY))
			.combined(with: .opacity)
	}

	private func reveal(scramble: ScrambleModel, frame: CGRect, pair: Bool) {
		guard case .welcome = destination else { return }
		let next = TimerModel(app: model, scramble: scramble)
		preview = frame
		isRevealing = true
		hasSeenWelcome = true
		withAnimation(reduceMotion ? .easeOut(duration: 0.18) : .smooth(duration: 0.42)) {
			destination = .timer(next)
		} completion: {
			isRevealing = false
			if pair { next.connectIfNeeded() }
		}
	}
}

private struct OrientationFollower: View {
	let staysPortrait: Bool
	@Environment(AppModel.self) private var model
	@Environment(\.scenePhase) private var scenePhase

	var body: some View {
		let orientation = staysPortrait ? .portrait : model.settings.device.timerLayout
		Color.clear
			.onChange(of: orientation, initial: true) { AppOrientation.apply(orientation) }
			.onChange(of: scenePhase) { if scenePhase == .active { AppOrientation.apply(orientation) } }
	}
}
