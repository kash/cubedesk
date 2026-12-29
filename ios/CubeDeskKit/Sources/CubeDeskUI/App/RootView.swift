import CubeDeskCore
import SwiftUI

extension EnvironmentValues {
	@Entry var automaticTimerLayout: DeviceSettings.TimerLayout? = nil
}

public struct RootView: View {
	private struct Handoff {
		let phoneLength: CGFloat
		let pair: Bool
	}

	@State private var model: AppModel
	@State private var timer: TimerModel?
	@State private var showsWelcome = false
	@State private var handoff: Handoff?
	@State private var screen = CGSize.zero
	@State private var hasHinge = false
	@Environment(\.horizontalSizeClass) private var widthClass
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
			if let error = model.startError {
				StartFailure(message: error) { await model.start() }
			}
			if showsWelcome || handoff != nil {
				WelcomeView(model: model, finish: reveal)
					.animation(swap) { $0.opacity(showsWelcome ? 1 : 0) }
					.allowsHitTesting(timer == nil)
					.accessibilityHidden(timer != nil)
			}
			if let timer {
				MainTabs(timer: timer, isVisible: handoff == nil)
					.allowsHitTesting(handoff == nil)
					.animation(showsWelcome ? nil : .smooth(duration: 0.44).delay(rotatesOnEntry ? 0.12 : 0)) {
						$0.scaleEffect(entranceScale)
					}
					.animation(swap) { $0.opacity(showsWelcome ? 0 : 1) }
					.task(id: rotatesOnEntry) { await showWhenReady(timer) }
			}
		}
		.rotationEffect(entranceAngle)
		.onGeometryChange(for: CGSize.self) { $0.size } action: { screen = $0 }
		.onChange(of: model.isReady, initial: true) {
			guard model.isReady, timer == nil, !showsWelcome else { return }
			let skip = skipsWelcome || hasSeenWelcome || !model.account.isGuest
			if skip { timer = TimerModel(app: model) } else { showsWelcome = true }
		}
		.animation(model.startError == nil ? .easeOut(duration: 0.2) : nil, value: model.startError)
		.background {
			if #available(iOS 27.1, *) {
				Color.clear.onHingeChange(isEnabled: !hasHinge) { _, context in
					if context.hinge != nil { hasHinge = true }
				}
			}
			if automaticLayout != .landscape {
				OrientationFollower(staysPortrait: timer == nil || hasHinge, opening: handoff != nil)
			}
		}
		.environment(\.automaticTimerLayout, automaticLayout)
		.environment(model)
		.preferredColorScheme(.dark)
		.task { await model.start() }
	}

	private var automaticLayout: DeviceSettings.TimerLayout? {
		guard hasHinge else { return nil }
		return widthClass == .regular ? .landscape : .portrait
	}

	private var rotatesOnEntry: Bool { !hasHinge && screen.width > screen.height }
	private var dissolve: Bool { reduceMotion || handoff?.phoneLength == 0 }
	private var swap: Animation? {
		if dissolve { return .easeInOut(duration: 0.2) }
		return rotatesOnEntry ? .linear(duration: 0.02).delay(0.1) : nil
	}

	private var entranceScale: CGFloat {
		guard showsWelcome, !reduceMotion, let handoff, handoff.phoneLength > 0 else { return 1 }
		return handoff.phoneLength / max(screen.width, screen.height, handoff.phoneLength)
	}

	private var entranceAngle: Angle {
		guard showsWelcome, handoff != nil, !dissolve, rotatesOnEntry else { return .zero }
		let orientation = UIApplication.shared.connectedScenes
			.compactMap { ($0 as? UIWindowScene)?.effectiveGeometry.interfaceOrientation }
			.first(where: \.isLandscape)
		return .degrees(orientation == .landscapeRight ? -90 : 90)
	}

	private func reveal(scramble: ScrambleModel, phoneLength: CGFloat, pair: Bool) {
		guard showsWelcome, timer == nil else { return }
		handoff = Handoff(phoneLength: phoneLength, pair: pair)
		hasSeenWelcome = true
		timer = TimerModel(app: model, scramble: scramble)
	}

	private func showWhenReady(_ timer: TimerModel) async {
		guard showsWelcome, let handoff else { return }
		let layout = model.settings.device.timerLayout
		let wantsLandscape = layout == .auto ? UIDevice.current.orientation.isLandscape : layout == .landscape
		if !hasHinge, rotatesOnEntry != wantsLandscape {
			do { try await Task.sleep(for: .milliseconds(700)) } catch { return }
		}
		guard !Task.isCancelled, showsWelcome else { return }
		withAnimation(dissolve ? swap : .smooth(duration: 0.42), completionCriteria: .removed) {
			showsWelcome = false
		} completion: {
			self.handoff = nil
			if handoff.pair { timer.connectIfNeeded() }
		}
	}
}

private struct OrientationFollower: View {
	let staysPortrait: Bool
	let opening: Bool
	@Environment(AppModel.self) private var model
	@Environment(\.scenePhase) private var scenePhase

	var body: some View {
		let orientation = staysPortrait ? .portrait : model.settings.device.timerLayout
		Color.clear
			.onChange(of: orientation, initial: true) {
				if opening {
					UIView.performWithoutAnimation { AppOrientation.apply(orientation) }
				} else {
					AppOrientation.apply(orientation)
				}
			}
			.onChange(of: scenePhase) { if scenePhase == .active { AppOrientation.apply(orientation) } }
	}
}
