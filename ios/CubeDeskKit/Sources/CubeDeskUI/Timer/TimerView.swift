import CubeDeskCore
import SwiftUI

struct TimerView: View {
	let model: TimerModel
	@Environment(\.scenePhase) private var scenePhase
	@Environment(\.isCubeArriving) private var isCubeArriving
	@State private var hasKeyboard = false
	@State private var timeCenter: CGPoint?

	var body: some View {
		GeometryReader { proxy in
			let layout = TimerLayout(size: proxy.size, insets: proxy.safeAreaInsets, model: model)
			ZStack {
				Backdrop(isLit: model.showsChrome)
					.animation(Motion.fade, value: model.showsChrome)
				TimerBackdrop(url: model.app.environment.timerBackground.imageURL)
					.opacity(model.showsChrome ? 1 : 0.55)
				HoldFlood(
					grip: model.floodGrip, isSolving: model.engine.isSolving, holdTime: model.settings.freezeTime,
					origin: holdOrigin(in: proxy)
				)
				RecordFlood(isShown: model.latest.celebration != nil, center: recordCenter(in: proxy))
				TouchSurface(router: model.touches, listensToKeyboard: listensToKeyboard)
					.ignoresSafeArea()
					.accessibilityHidden(true)
				if model.engine.isInspecting {
					InspectionFlood(model: model)
						.transition(.opacity)
					HoldFlood(
						grip: model.floodGrip, isSolving: false, holdTime: model.settings.freezeTime,
						origin: holdOrigin(in: proxy)
					)
				}
				content(layout)
				TimeStage(model: model, layout: layout, center: timeCenter)
				if model.engine.isInspecting || model.showsSmartCancel { cancel }
				TimingNotice(model: model)
					.offset(y: model.latest.celebration == nil ? 0 : layout.capHeight(layout.activeFontSize) / 2 + 34)
				Confetti(bursts: model.latest.confettiBursts)
					.ignoresSafeArea()
			}
			.coordinateSpace(.named(TimeStage.space))
			.animation(Motion.fade, value: model.engine.isInspecting)
		}
		.onPreferenceChange(TimeCenterKey.self) { center in
			Task { @MainActor in timeCenter = center }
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

	@ViewBuilder
	private func content(_ layout: TimerLayout) -> some View {
		if layout.isLandscape {
			LandscapeTimer(model: model, layout: layout)
		} else {
			PortraitTimer(model: model, layout: layout)
		}
	}

	private var cancel: some View {
		IconButton("Cancel", systemImage: "xmark") { model.engine.cancel() }
			.padding(.trailing, Spacing.margin)
			.padding(.top, Spacing.xs)
			.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
			.transition(.opacity)
	}

	private func holdOrigin(in proxy: GeometryProxy) -> CGPoint {
		if model.input == .touch, let point = model.touches.lastPoint { return point }
		let full = proxy.size.height + proxy.safeAreaInsets.top + proxy.safeAreaInsets.bottom
		return CGPoint(x: (proxy.size.width + proxy.safeAreaInsets.leading + proxy.safeAreaInsets.trailing) / 2, y: full)
	}

	private func recordCenter(in proxy: GeometryProxy) -> UnitPoint {
		guard let timeCenter else { return .center }
		let height = proxy.size.height + proxy.safeAreaInsets.top + proxy.safeAreaInsets.bottom
		let width = proxy.size.width + proxy.safeAreaInsets.leading + proxy.safeAreaInsets.trailing
		return UnitPoint(
			x: (timeCenter.x + proxy.safeAreaInsets.leading) / width, y: (timeCenter.y + proxy.safeAreaInsets.top) / height
		)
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
