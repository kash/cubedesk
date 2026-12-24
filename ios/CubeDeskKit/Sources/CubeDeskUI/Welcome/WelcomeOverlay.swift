import SwiftUI

struct WelcomeOverlay: View {
	let director: WelcomeDirector

	var body: some View {
		VStack(spacing: 0) {
			Color.clear
				.frame(minHeight: 44)
				.allowsHitTesting(false)
				.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { director.layout(slot: $0) }
			panel
				.padding(.horizontal, Spacing.xl)
				.padding(.bottom, Spacing.m)
				.frame(maxWidth: 480)
				.layoutPriority(1)
		}
		.overlay(alignment: .top) { topBar }
		.background { holdForAccessibility }
	}

	private var topBar: some View {
		HStack {
			if showsBack {
				Button(action: director.goBack) {
					Image(systemName: "chevron.left")
						.font(.body.weight(.semibold))
						.foregroundStyle(Palette.text)
						.frame(width: ControlHeight.compact, height: ControlHeight.compact)
						.contentShape(.rect)
				}
				.buttonStyle(.plain)
				.accessibilityLabel("Back")
				.transition(.opacity)
			}
			Spacer()
			if showsLogIn {
				Button("Log in", action: director.goToLogIn)
					.buttonStyle(.quiet)
					.transition(.opacity)
			}
		}
		.frame(height: ControlHeight.compact)
		.padding(.horizontal, Spacing.m)
	}

	@ViewBuilder
	private var panel: some View {
		switch director.panelBeat {
		case .mark, .leaving:
			Color.clear.frame(height: 1)
		case .invite, .holding, .ready, .solving, .solved:
			InvitePanel(director: director, beat: director.panelBeat).transition(.settle).allowsHitTesting(director.waitsForContinue)
		case .choosing:
			FittingScroll { EventPanel(director: director) }.transition(.settle)
		case .account(let step):
			FittingScroll { AccountPanel(director: director, step: step) }.transition(.settle)
		}
	}

	@ViewBuilder
	private var holdForAccessibility: some View {
		if director.beat == .invite || director.beat == .mark {
			Color.clear
				.accessibilityElement()
				.accessibilityLabel("Start the timer")
				.accessibilityHint("Holds the timer until it turns green, then lets go")
				.accessibilityAddTraits(.isButton)
				.accessibilityAction { director.runWithoutHolding() }
				.allowsHitTesting(false)
		}
	}

	private var showsBack: Bool {
		if case .account = director.beat { return true }
		return false
	}

	private var showsLogIn: Bool {
		switch director.beat {
		case .account, .leaving, .holding, .ready, .solving: false
		default: true
		}
	}
}
