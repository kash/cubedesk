import CubeDeskCore
import SwiftUI

struct WelcomeView: View {
	private enum Page {
		case welcome, puzzle, layout, input

		var title: String {
			switch self {
			case .welcome: "Let’s set up your timer"
			case .puzzle: "What do you solve most?"
			case .layout: "Choose your layout"
			case .input: "How do you time solves?"
			}
		}
	}

	let model: AppModel
	let finish: (ScrambleModel, CGRect, Bool) -> Void

	@State private var page = Page.welcome
	@State private var practice = WelcomePractice()
	@State private var event = EventType.cube3x3
	@State private var layout: DeviceSettings.TimerLayout
	@State private var input: DeviceSettings.TimerInput
	@AppStorage(ModuleBox.key) private var module: DeviceSettings.TimerModule?
	@State private var scramble: ScrambleModel
	@State private var phoneFrame = CGRect.zero
	@State private var accountStep: AccountStep?
	@State private var accountResult: AccountResult?
	@Environment(\.scenePhase) private var scenePhase
	@Environment(\.accessibilityReduceMotion) private var reduceMotion
	@AccessibilityFocusState private var readsTitle: Bool

	init(model: AppModel, finish: @escaping (ScrambleModel, CGRect, Bool) -> Void) {
		self.model = model
		self.finish = finish
		_layout = State(initialValue: model.settings.device.timerLayout)
		_input = State(initialValue: model.settings.device.timerInput)
		_scramble = State(initialValue: ScrambleModel(provider: model.scrambles))
	}

	private var showsPhone: Bool { page == .layout || page == .input }
	private var animation: Animation? { reduceMotion ? nil : .smooth(duration: 0.32) }

	var body: some View {
		GeometryReader { proxy in
			let compact = proxy.size.height < 700
			ScrollView {
				VStack(spacing: compact ? 20 : 28) {
					hero(compact: compact)
					header
					options
					actions
				}
				.padding(.horizontal, Spacing.xl)
				.padding(.vertical, Spacing.l)
				.frame(maxWidth: 450)
				.frame(maxWidth: .infinity)
			}
			.defaultScrollAnchor(.center, for: .alignment)
			.scrollBounceBehavior(.basedOnSize)
			.scrollIndicators(.hidden)
			.safeAreaInset(edge: .top, spacing: 0) {
				if page == .welcome {
					Lockup()
						.fill(Palette.text)
						.aspectRatio(Lockup.aspectRatio, contentMode: .fit)
						.frame(height: 22)
						.padding(.vertical, Spacing.l)
						.accessibilityLabel("CubeDesk")
				}
			}
			.safeAreaInset(edge: .bottom, spacing: 0) { accountLink }
		}
		.foregroundStyle(Palette.text)
		.multilineTextAlignment(.center)
		.sheet(item: $accountStep, onDismiss: accountDismissed) { step in
			AccountSheet(step: step) { accountResult = $0 }
		}
		.onAppear { Haptics.shared.prepare() }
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
		if showsPhone {
			WelcomePhone(
				event: event, scramble: scramble, landscape: layout == .landscape,
				input: page == .input ? input : .touch, compact: compact,
				practice: page == .input && input == .touch ? practice : nil
			)
			.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { phoneFrame = $0 }
			.transition(.opacity)
		} else {
			WelcomePuzzle(event: event, large: page == .welcome, compact: compact)
				.transition(.opacity)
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
				.contentTransition(.opacity)
		}
		.fixedSize(horizontal: false, vertical: true)
		.id(page)
		.transition(.opacity)
	}

	private var detail: String {
		switch page {
		case .welcome: "Choose your puzzle, layout, and controls."
		case .puzzle: "Your timer will open with this puzzle."
		case .layout: "Preview your timer upright or on its side."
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
		case .welcome: EmptyView()
		case .puzzle: WelcomeEvents(event: $event, animation: animation)
		case .layout: WelcomeLayouts(selection: $layout, animation: animation)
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
					.transition(.opacity)
				}
				Button(action: advance) {
					HStack(spacing: Spacing.s) {
						Text(actionTitle).contentTransition(.opacity)
						Image(systemName: "arrow.right").font(.subheadline.weight(.bold))
					}
					.padding(.horizontal, 22)
					.frame(minHeight: 48)
					.foregroundStyle(Palette.onAccent)
					.background(Palette.white, in: .capsule)
				}
			}
			.font(.body.weight(.semibold))
			.buttonStyle(PressFadeStyle())
			if page == .welcome {
				Button("Skip setup") { finish(scramble, .zero, false) }.buttonStyle(.quiet)
			} else if page == .input {
				Button("Use touch for now") { apply(.touch) }
					.buttonStyle(.quiet)
					.opacity(input == .touch ? 0 : 1)
					.disabled(input == .touch)
					.accessibilityHidden(input == .touch)
			}
		}
	}

	private var actionTitle: String {
		switch page {
		case .welcome: "Get started"
		case .puzzle, .layout: "Continue"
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
		if model.account.isGuest {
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
		case .welcome: withAnimation(animation) { page = .puzzle }
		case .puzzle: withAnimation(animation) { page = .layout }
		case .layout: withAnimation(animation) { page = .input }
		case .input: apply(input)
		}
	}

	private func back() {
		Haptics.shared.select()
		withAnimation(animation) {
			switch page {
			case .welcome: break
			case .puzzle: page = .welcome
			case .layout: page = .puzzle
			case .input: page = .layout
			}
		}
	}

	private func apply(_ choice: DeviceSettings.TimerInput) {
		model.settings.update {
			$0.eventType = event.id
			$0.device.timerLayout = layout
			$0.device.timerInput = choice
			if choice == .touch { $0.manualEntry = false }
		}
		if layout == .landscape, module == nil, ScramblePuzzle.supports(event.scramble) {
			module = .scramble
		}
		finish(scramble, phoneFrame, choice != .touch)
	}
}
