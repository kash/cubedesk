import CubeDeskCore
import SwiftUI

struct TimerView: View {
	let model: TimerModel
	@Environment(\.scenePhase) private var scenePhase
	@Environment(\.automaticTimerLayout) private var automaticLayout
	@State private var hasKeyboard = false

	var body: some View {
		GeometryReader { proxy in
			let layout = TimerLayout(
				frame: proxy.frame(in: .global), insets: proxy.safeAreaInsets, scrambleType: model.scramble.typeID,
				showsDevice: model.input != .touch, automaticLayout: automaticLayout
			)
			ZStack {
				Backdrop()
				TouchSurface(router: model.touches, listensToKeyboard: listensToKeyboard)
					.ignoresSafeArea()
					.accessibilityHidden(true)
				Confetti(solveID: model.latest.confettiSolveID)
					.ignoresSafeArea()
				if layout.usesColumns {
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
			if scenePhase != .active { model.touches.cancelHold() }
			if scenePhase == .background { model.enteredBackground() }
		}
		.onAppear {
			model.isOnScreen = true
			Haptics.shared.prepare()
		}
		.onDisappear {
			model.touches.cancelHold()
			model.isOnScreen = false
		}
	}

	private var keepsAwake: Bool {
		model.isOnScreen && scenePhase == .active
	}

	private var listensToKeyboard: Bool {
		hasKeyboard && model.isOnScreen && model.sheet == nil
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

	var body: some View {
		TabBarFader(isHidden: model.isOnScreen && !model.showsChrome)
			.onChange(of: TimerModel.Context(model.settings), initial: true) { model.followSettings() }
			.onChange(of: model.scramble.text) { model.followScramble() }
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
