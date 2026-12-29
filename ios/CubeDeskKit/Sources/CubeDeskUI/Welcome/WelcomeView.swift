import CubeDeskCore
import SwiftUI

struct WelcomeView: View {
	private enum Page: Int {
		case welcome, puzzle, shortcuts, layout, input

		var title: String {
			switch self {
			case .welcome: "Let’s set up your timer"
			case .puzzle: "What do you solve most?"
			case .shortcuts: "Swipe on the timer"
			case .layout: "Choose your layout"
			case .input: "How do you time solves?"
			}
		}
	}

	let model: AppModel
	let finish: (ScrambleModel, CGFloat, Bool) -> Void

	@State private var page = Page.welcome
	@State private var advancing = true
	@State private var isOpening = false
	@State private var cube: CubeStage?
	@State private var practice = WelcomePractice()
	@State private var event = EventType.cube3x3
	@State private var layout: DeviceSettings.TimerLayout
	@State private var phoneLayout = DeviceSettings.TimerLayout.portrait
	@State private var input: DeviceSettings.TimerInput
	@AppStorage(ModuleBox.key) private var module: DeviceSettings.TimerModule?
	@State private var scramble: ScrambleModel
	@State private var phoneLength: CGFloat = 0
	@State private var accountStep: AccountStep?
	@State private var accountResult: AccountResult?
	@Environment(\.scenePhase) private var scenePhase
	@Environment(\.automaticTimerLayout) private var automaticLayout
	@Environment(\.accessibilityReduceMotion) private var reduceMotion
	@AccessibilityFocusState private var readsTitle: Bool

	init(model: AppModel, finish: @escaping (ScrambleModel, CGFloat, Bool) -> Void) {
		self.model = model
		self.finish = finish
		_layout = State(initialValue: model.settings.device.timerLayout)
		_input = State(initialValue: model.settings.device.timerInput)
		_scramble = State(initialValue: ScrambleModel(provider: model.scrambles))
	}

	private var showsPhone: Bool { page == .layout || page == .input }
	private var effectiveLayout: DeviceSettings.TimerLayout {
		automaticLayout ?? (layout == .auto ? phoneLayout : layout)
	}
	private var animation: Animation? { reduceMotion ? nil : .smooth(duration: 0.32) }
	private var direction: CGFloat { advancing ? 1 : -1 }
	private var titleDelay: Double { page == .puzzle ? 0.125 : 0.08 }

	var body: some View {
		GeometryReader { proxy in
			let compact = proxy.size.height < 700
			let spacing: CGFloat = compact ? 20 : 28
			ScrollView {
				VStack(spacing: 0) {
					if page == .welcome {
						Lockup()
							.fill(Palette.text)
							.aspectRatio(Lockup.aspectRatio, contentMode: .fit)
							.frame(height: 22)
							.padding(.vertical, Spacing.l)
							.accessibilityLabel("CubeDesk")
							.transition(.drift(y: -6))
					}
					Spacer(minLength: 0)
					VStack(spacing: spacing) {
						hero(compact: compact)
						if !isOpening {
							controls(spacing: spacing)
								.transition(.opacity.animation(.easeOut(duration: 0.13)))
						}
					}
					.padding(.horizontal, Spacing.xl)
					.padding(.vertical, Spacing.l)
					.frame(maxWidth: 450)
					Spacer(minLength: 0)
					if !isOpening, model.account.isGuest {
						ZStack { accountLink }
							.frame(minHeight: ControlHeight.compact + Spacing.s)
							.transition(.opacity.animation(.easeOut(duration: 0.13)))
					}
				}
				.frame(maxWidth: .infinity, minHeight: proxy.size.height)
			}
			.scrollBounceBehavior(.basedOnSize)
			.scrollClipDisabled(isOpening)
			.scrollIndicators(.hidden)
			.transaction { if reduceMotion { $0.disablesAnimations = true } }
		}
		.frame(
			width: isOpening ? phoneLength + Spacing.xl * 2 : nil,
			height: isOpening ? phoneLength + Spacing.l * 2 : nil
		)
		.geometryGroup()
		.frame(maxWidth: .infinity, maxHeight: .infinity)
		.ignoresSafeArea(.container, edges: isOpening ? .all : [])
		.foregroundStyle(Palette.text)
		.allowsHitTesting(!isOpening)
		.multilineTextAlignment(.center)
		.sheet(item: $accountStep, onDismiss: accountDismissed) { step in
			AccountSheet(step: step) { accountResult = $0 }
		}
		.onAppear { Haptics.shared.prepare() }
		.task {
			guard automaticLayout == nil else { return }
			let device = UIDevice.current
			device.beginGeneratingDeviceOrientationNotifications()
			defer { device.endGeneratingDeviceOrientationNotifications() }
			phoneLayout = device.orientation.isLandscape ? .landscape : .portrait
			let changes = NotificationCenter.default.notifications(named: UIDevice.orientationDidChangeNotification)
			for await _ in changes.map({ _ in () }) {
				guard !isOpening, device.orientation.isValidInterfaceOrientation else { continue }
				withAnimation(animation) { phoneLayout = device.orientation.isLandscape ? .landscape : .portrait }
			}
		}
		.onChange(of: event, initial: true) {
			if scramble.typeID != event.scramble { scramble.load(typeID: event.scramble) }
			if !event.supportsSmartCube && input == .smartCube { input = .touch }
		}
		.onChange(of: page) {
			practice.reset()
			readsTitle = true
		}
		.onChange(of: input) { practice.reset() }
		.onChange(of: accountStep) { practice.reset() }
		.onChange(of: scenePhase) { if scenePhase != .active { practice.reset() } }
	}

	@ViewBuilder
	private func hero(compact: Bool) -> some View {
		if page == .shortcuts {
			SwipePractice()
				.transition(.welcomeHero(y: 18 * direction, scale: 0.84))
		} else if showsPhone {
			WelcomePhone(
				event: event, scramble: scramble, landscape: effectiveLayout == .landscape,
				input: page == .input ? input : .touch,
				length: isOpening ? phoneLength : (compact ? 222 : 292),
				practice: page == .input && input == .touch ? practice : nil
			)
			.onGeometryChange(for: CGFloat.self) { $0.size.height } action: { phoneLength = $0 }
			.transition(.welcomeHero(y: 22 * direction, scale: 0.84))
		} else {
			WelcomePuzzle(event: event, large: page == .welcome, compact: compact, stage: $cube)
				.transition(.welcomeHero(y: 18 * direction, scale: 0.62))
		}
	}

	private func controls(spacing: CGFloat) -> some View {
		VStack(spacing: spacing) {
			header
				.id(page)
				.transition(.welcomeSwap(y: 12 * direction, delay: titleDelay))
			if page != .shortcuts {
				options
					.id(page)
					.transition(.welcomeSwap(y: 18 * direction, delay: titleDelay + 0.035))
			}
			actions
		}
	}

	private var header: some View {
		VStack(spacing: 9) {
			Text(page.title)
				.font(.system(page == .welcome ? .title : .title2, weight: .bold))
				.tracking(-0.5)
				.accessibilityAddTraits(.isHeader)
				.accessibilityFocused($readsTitle)
			Text(detail)
				.font(.subheadline)
				.foregroundStyle(Palette.secondaryText)
				.id(input)
				.transition(.welcomeSwap(y: 5))
		}
		.fixedSize(horizontal: false, vertical: true)
	}

	private var detail: String {
		switch page {
		case .welcome:
			automaticLayout == nil ? "Choose your puzzle, layout, and controls." : "Choose your puzzle and controls."
		case .puzzle: "Your timer will open with this puzzle."
		case .shortcuts: "Try it on the sample time. Nothing gets saved."
		case .layout: "Auto rotates the timer with your phone."
		case .input:
			switch input {
			case .touch: practice.hint
			case .smartCube: "Scramble, then turn to start. Solve to stop."
			case .smartTimer: "Send times to your phone over Bluetooth."
			}
		}
	}

	@ViewBuilder
	private var options: some View {
		switch page {
		case .welcome, .shortcuts: EmptyView()
		case .puzzle: WelcomeEvents(event: $event, animation: animation)
		case .layout:
			WelcomeLayouts(selection: $layout, animation: reduceMotion ? nil : .spring(response: 0.5, dampingFraction: 0.88))
		case .input: WelcomeInputs(selection: $input, event: event, animation: animation)
		}
	}

	private var actions: some View {
		VStack(spacing: Spacing.xs) {
			HStack(spacing: 10) {
				if page != .welcome {
					Button(action: back) {
						Image(systemName: "arrow.left")
							.frame(width: 48, height: 48)
							.background(Palette.raised, in: .circle)
					}
					.accessibilityLabel("Back")
					.transition(.welcomeSwap(y: 0, scale: 0.7))
				}
				Button(action: advance) {
					HStack(spacing: Spacing.s) {
						Text(actionTitle)
							.id(actionTitle)
							.transition(.welcomeSwap(y: 6 * direction))
						Image(systemName: "arrow.right").font(.subheadline.weight(.bold))
					}
					.padding(.horizontal, 22)
					.frame(minHeight: 48)
					.foregroundStyle(Palette.onAccent)
					.background(Palette.white, in: .capsule)
				}
			}
			.font(.body.weight(.semibold))
			.buttonStyle(WelcomeButtonStyle())
			if page == .welcome {
				Button("Skip setup") { finish(scramble, .zero, false) }
					.buttonStyle(.quiet)
					.transition(.welcomeSwap(y: 5, delay: 0.17))
			} else if showsPhone {
				Button("Use touch for now") { apply(.touch) }
					.buttonStyle(.quiet)
					.opacity(page == .input && input != .touch ? 1 : 0)
					.disabled(page != .input || input == .touch)
					.accessibilityHidden(page != .input || input == .touch)
			}
		}
	}

	private var actionTitle: String {
		switch page {
		case .welcome: "Get started"
		case .puzzle, .shortcuts, .layout: "Continue"
		case .input:
			switch input {
			case .touch: "Open timer"
			case .smartCube: "Connect cube"
			case .smartTimer: "Connect timer"
			}
		}
	}

	@ViewBuilder
	private var accountLink: some View {
		if page == .welcome {
			Button { accountStep = .logIn } label: {
				Text("Already have an account? \(Text("Log in").foregroundStyle(Palette.text).bold())")
			}
			.buttonStyle(.quiet)
			.padding(.bottom, Spacing.s)
		} else if page == .input {
			Button("Create an account to sync solves") { accountStep = .signUp }
				.buttonStyle(.quiet)
				.padding(.bottom, Spacing.s)
		}
	}

	private func accountDismissed() {
		guard let result = accountResult else { return }
		accountResult = nil
		switch result {
		case .loggedIn: finish(scramble, .zero, false)
		case .created:
			if page == .welcome { advance() }
		}
	}

	private func advance() {
		Haptics.shared.select()
		switch page {
		case .welcome: move(to: .puzzle)
		case .puzzle: move(to: .shortcuts)
		case .shortcuts: move(to: automaticLayout == nil ? .layout : .input)
		case .layout: move(to: .input)
		case .input: apply(input)
		}
	}

	private func back() {
		Haptics.shared.select()
		switch page {
		case .welcome: break
		case .puzzle: move(to: .welcome)
		case .shortcuts: move(to: .puzzle)
		case .layout: move(to: .shortcuts)
		case .input: move(to: automaticLayout == nil ? .layout : .shortcuts)
		}
	}

	private func move(to next: Page) {
		advancing = next.rawValue > page.rawValue
		withAnimation(reduceMotion ? nil : .smooth(duration: 0.44)) { page = next }
	}

	private func apply(_ choice: DeviceSettings.TimerInput) {
		guard !isOpening else { return }
		model.settings.update {
			$0.eventType = event.id
			if automaticLayout == nil { $0.device.timerLayout = layout }
			$0.device.timerInput = choice
			if choice == .touch { $0.manualEntry = false }
		}
		if effectiveLayout == .landscape, module == nil, ScramblePuzzle.supports(event.scramble) {
			module = .scramble
		}
		withAnimation(reduceMotion ? nil : .easeInOut(duration: 0.22)) {
			isOpening = true
		} completion: {
			practice.reset()
			finish(scramble, phoneLength, choice != .touch)
		}
	}
}

private struct WelcomeButtonStyle: ButtonStyle {
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	func makeBody(configuration: Configuration) -> some View {
		configuration.label
			.animation(.easeOut(duration: 0.14)) { view in
				view
					.scaleEffect(configuration.isPressed && !reduceMotion ? 0.96 : 1)
					.opacity(configuration.isPressed ? 0.85 : 1)
			}
	}
}

extension AnyTransition {
	static func welcomeSwap(y: CGFloat, scale: CGFloat = 1, delay: Double = 0.08) -> AnyTransition {
		.asymmetric(
			insertion: .drift(y: y).combined(with: .scale(scale: scale))
				.animation(.smooth(duration: 0.32).delay(delay)),
			removal: .drift(y: -y * 0.65).combined(with: .scale(scale: scale))
				.animation(.easeOut(duration: 0.11))
		)
	}

	fileprivate static func welcomeHero(y: CGFloat, scale: CGFloat) -> AnyTransition {
		.asymmetric(
			insertion: .drift(y: y).combined(with: .scale(scale: scale))
				.animation(.smooth(duration: 0.38).delay(0.025)),
			removal: .drift(y: -y).combined(with: .scale(scale: scale))
				.animation(.easeInOut(duration: 0.165))
		)
	}
}
