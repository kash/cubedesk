import CubeDeskCore
import SwiftUI

struct TimerView: View {
	let model: TimerModel
	@Environment(\.scenePhase) private var scenePhase
	@Environment(\.isCubeArriving) private var isCubeArriving
	@State private var hasKeyboard = false

	var body: some View {
		GeometryReader { proxy in
			let layout = TimerLayout(size: proxy.size, insets: proxy.safeAreaInsets, scrambleType: model.scramble.typeID)
			ZStack {
				Backdrop()
				TimerBackdrop(url: model.app.environment.timerBackground.imageURL)
				TouchSurface(router: model.touches, listensToKeyboard: listensToKeyboard)
					.ignoresSafeArea()
					.accessibilityHidden(true)
				Confetti(bursts: model.latest.confettiBursts)
					.ignoresSafeArea()
				if layout.isLandscape {
					LandscapeTimer(model: model, layout: layout)
				} else {
					PortraitTimer(model: model, layout: layout)
				}
				if model.showsCancel { cancel }
			}
			.animation(Motion.fade, value: model.showsCancel)
		}
		.ignoresSafeArea(.keyboard)
		.toolbarVisibility(model.settings.focusMode ? .hidden : .automatic, for: .tabBar)
		.background { TabBarFader(isHidden: hidesTabBar) }
		.modifier(TimerSheets(model: model))
		.modifier(HardwareKeyboardReader(isConnected: $hasKeyboard))
		.statusBarHidden(!model.showsChrome)
		.persistentSystemOverlays(model.engine.isActive ? .hidden : .automatic)
		.defersSystemGestures(on: model.engine.isActive ? .all : [])
		.onChange(of: TimerModel.Context(model.settings), initial: true) { model.followSettings() }
		.onChange(of: model.scramble.text) { model.followScramble() }
		.onChange(of: keepsAwake, initial: true) { UIApplication.shared.isIdleTimerDisabled = keepsAwake }
		.onChange(of: scenePhase) {
			if scenePhase == .background { model.enteredBackground() }
		}
		.onAppear {
			Haptics.shared.prepare()
			SoundEffects.shared.prepare()
		}
	}

	private var cancel: some View {
		IconButton("Cancel", systemImage: "xmark") { model.engine.cancel() }
			.padding(.trailing, Spacing.margin)
			.padding(.top, Spacing.s + 3)
			.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
			.transition(.opacity)
	}

	private var hidesTabBar: Bool {
		model.isOnScreen && !model.showsChrome
	}

	private var keepsAwake: Bool {
		model.isOnScreen && scenePhase == .active
	}

	private var listensToKeyboard: Bool {
		hasKeyboard && model.isOnScreen && model.sheet == nil && !model.isNamingSession && !isCubeArriving
	}
}
