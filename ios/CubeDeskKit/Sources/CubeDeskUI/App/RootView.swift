import CubeDeskCore
import SwiftUI

public struct RootView: View {
	@State private var model: AppModel
	@State private var isTimerRevealed = false
	@State private var cubeDestination: CGRect?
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
				MainTabs()
					.environment(\.isCubeArriving, showsWelcome)
					.opacity(isTimerVisible ? 1 : 0)
					.allowsHitTesting(isTimerVisible)
					.accessibilityHidden(!isTimerVisible)
					.onPreferenceChange(CubeDestinationKey.self) { frame in
						Task { @MainActor in cubeDestination = frame }
					}
				if showsWelcome { welcome }
			} else if let error = model.startError {
				StartFailure(message: error) { await model.start() }
			}
		}
		.environment(model)
		.preferredColorScheme(.dark)
		.task { await model.start() }
		#if os(iOS)
		.onChange(of: orientation, initial: true) { AppOrientation.apply(orientation) }
		#endif
	}

	private var orientation: DeviceSettings.TimerLayout {
		showsWelcome ? .portrait : model.settings.device.timerLayout
	}

	private var welcome: some View {
		WelcomeView(
			account: WelcomeAccount(store: model.account),
			destination: cubeDestination,
			onReveal: { result in
				if result.account != .loggedIn { model.settings.update { $0.eventType = result.event.id } }
				withAnimation(.easeOut(duration: 0.5)) { isTimerRevealed = true }
			},
			onFinish: { _ in
				hasSeenWelcome = true
			}
		)
	}
}

struct CubeDestinationKey: PreferenceKey {
	static let defaultValue: CGRect? = nil

	static func reduce(value: inout CGRect?, nextValue: () -> CGRect?) {
		value = value ?? nextValue()
	}
}
