import CubeDeskCore
import SwiftUI

struct TimerView: View {
	let model: TimerModel
	@Environment(\.scenePhase) private var scenePhase
	@Environment(\.isTimerCovered) private var isCovered
	@State private var hasKeyboard = false

	var body: some View {
		GeometryReader { proxy in
			let layout = TimerLayout(
				size: proxy.size, insets: proxy.safeAreaInsets, scrambleType: model.scramble.typeID,
				showsDevice: model.input != .touch
			)
			ZStack {
				Backdrop()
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
				CancelButton(model: model)
			}
			.modifier(CancelFade(model: model))
		}
		.ignoresSafeArea(.keyboard)
		.background { TimerFollower(model: model) }
		.modifier(TimerSheets(model: model))
		.modifier(HardwareKeyboardReader(isConnected: $hasKeyboard))
		.modifier(TimerChrome(model: model))
		.onChange(of: keepsAwake, initial: true) { UIApplication.shared.isIdleTimerDisabled = keepsAwake }
		.onChange(of: scenePhase) {
			if scenePhase == .background { model.enteredBackground() }
		}
		.onAppear { Haptics.shared.prepare() }
	}

	private var keepsAwake: Bool {
		model.isOnScreen && scenePhase == .active
	}

	private var listensToKeyboard: Bool {
		hasKeyboard && model.isOnScreen && model.sheet == nil && !model.isNamingSession && !isCovered
	}
}

private struct CancelButton: View {
	let model: TimerModel

	var body: some View {
		if model.showsCancel {
			IconButton("Cancel", systemImage: "xmark") { model.engine.cancel() }
				.padding(.trailing, Spacing.margin)
				.padding(.top, Spacing.s + 3)
				.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
				.transition(.opacity)
		}
	}
}

private struct CancelFade: ViewModifier {
	let model: TimerModel

	func body(content: Content) -> some View {
		content.animation(Motion.fade, value: model.showsCancel)
	}
}

private struct TimerFollower: View {
	let model: TimerModel
	@Environment(DropdownCenter.self) private var dropdowns

	var body: some View {
		TabBarFader(isHidden: model.isOnScreen && !model.showsChrome)
			.onChange(of: TimerModel.Context(model.settings), initial: true) { model.followSettings() }
			.onChange(of: model.scramble.text) { model.followScramble() }
			.onChange(of: model.showsChrome) { if !model.showsChrome { dropdowns.dismiss() } }
	}
}

private struct TimerChrome: ViewModifier {
	let model: TimerModel

	func body(content: Content) -> some View {
		let isActive = model.engine.isActive
		content
			.statusBarHidden(!model.showsChrome)
			.persistentSystemOverlays(isActive ? .hidden : .automatic)
			.defersSystemGestures(on: isActive ? .all : [])
	}
}
