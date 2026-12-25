import CubeDeskCore
import SwiftUI

public struct RootView: View {
	@State private var model: AppModel
	@Environment(\.scenePhase) private var scenePhase
	@State private var isTimerRevealed = false
	@State private var timePlace: TimePlace?
	@AppStorage("hasSeenWelcome") private var hasSeenWelcome = false
	private let skipsWelcome: Bool

	public init(model: AppModel, skipsWelcome: Bool = false) {
		_model = State(initialValue: model)
		self.skipsWelcome = skipsWelcome
		TimerFont.registerAll()
	}

	private var showsWelcome: Bool { !hasSeenWelcome && !skipsWelcome }

	private var isTimerVisible: Bool { !showsWelcome || isTimerRevealed }

	public var body: some View {
		ZStack {
			Palette.canvas.ignoresSafeArea()
			if model.isReady {
				MainTabs(isVisible: isTimerVisible)
					.transition(.opacity)
					.environment(\.isTimerCovered, showsWelcome)
					.opacity(isTimerVisible ? 1 : 0)
					.allowsHitTesting(isTimerVisible)
					.onPreferenceChange(TimePlaceKey.self) { place in
						Task { @MainActor in timePlace = place }
					}
				if showsWelcome { welcome }
			} else if let error = model.startError {
				StartFailure(message: error) { await model.start() }
			}
		}
		.animation(.easeOut(duration: 0.2), value: model.isReady)
		.environment(model)
		.preferredColorScheme(.dark)
		.task { await model.start() }
		.onChange(of: orientation, initial: true) { AppOrientation.apply(orientation) }
		.onChange(of: scenePhase) { if scenePhase == .active { AppOrientation.apply(orientation) } }
	}

	private var orientation: DeviceSettings.TimerLayout {
		showsWelcome ? .portrait : model.settings.device.timerLayout
	}

	private var welcome: some View {
		WelcomeView(
			account: WelcomeAccount(store: model.account),
			time: timePlace,
			onChoose: { event in
				Task { await model.scrambles.prepare(event.scramble) }
			},
			onReveal: { result in
				if result.account != .loggedIn { model.settings.update { $0.eventType = result.event.id } }
				withAnimation(.easeOut(duration: 0.5).delay(0.24)) { isTimerRevealed = true }
			},
			onFinish: {
				hasSeenWelcome = true
			}
		)
	}
}
