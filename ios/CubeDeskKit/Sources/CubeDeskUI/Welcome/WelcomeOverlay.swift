import SwiftUI

struct WelcomeOverlay: View {
	let director: WelcomeDirector

	var body: some View {
		ZStack(alignment: .top) {
			if director.page.showsForm, case .account(let step) = director.page {
				WelcomeFormPage(director: director, step: step).transition(.swap)
			} else {
				pages.transition(.swap)
			}
			bar
		}
		.overlay(alignment: .bottom) {
			if director.beat == .invite {
				Button("I have an account", action: director.goToLogIn)
					.buttonStyle(.quiet)
					.padding(.bottom, Spacing.s)
					.transition(.swap)
			}
		}
		.background { holdForAccessibility }
	}

	private var pages: some View {
		VStack(spacing: 0) {
			Color.clear
				.frame(height: max(director.layout.timeFrame.maxY - director.layout.insets.top, 0))
				.allowsHitTesting(false)
			ZStack(alignment: .top) {
				switch director.page {
				case .choosing: scrolling { WelcomeEventPage(director: director) }.transition(.swap)
				case .account: scrolling { WelcomeAccountPage(director: director) }.transition(.swap)
				case .mark, .leaving: Color.clear.allowsHitTesting(false)
				default: WelcomeSolvePage(director: director).padding(.horizontal, Spacing.margin).transition(.swap)
				}
			}
			.frame(maxHeight: .infinity, alignment: .top)
		}
	}

	private func scrolling(@ViewBuilder _ content: @escaping () -> some View) -> some View {
		GeometryReader { proxy in
			ScrollView {
				content()
					.padding(.horizontal, Spacing.margin)
					.padding(.top, proxy.size.height < 320 ? Spacing.l : Spacing.xxl)
					.padding(.bottom, Spacing.s)
					.frame(maxWidth: 480)
					.frame(maxWidth: .infinity, minHeight: proxy.size.height)
			}
			.scrollBounceBehavior(.basedOnSize)
			.scrollIndicators(.hidden)
		}
	}

	private var bar: some View {
		HStack {
			if showsBack {
				IconButton("Back", systemImage: "chevron.left", action: director.goBack).transition(.swap)
			}
			Spacer(minLength: 0)
		}
		.frame(height: ControlHeight.compact)
		.padding(.horizontal, Spacing.margin)
		.padding(.top, Spacing.s)
		.dynamicTypeSize(...DynamicTypeSize.accessibility1)
	}

	private var showsBack: Bool {
		if case .account = director.beat { true } else { false }
	}

	@ViewBuilder
	private var holdForAccessibility: some View {
		if director.beat == .invite || director.beat == .mark || director.beat == .solving {
			let isSolving = director.beat == .solving
			Color.clear
				.accessibilityElement()
				.accessibilityLabel(isSolving ? "Stop the timer" : "Start the timer")
				.accessibilityHint(isSolving ? "" : "Holds until it turns green, then lets go")
				.accessibilityAddTraits(.isButton)
				.accessibilityAction { if isSolving { director.stopSolve() } else { director.runWithoutHolding() } }
				.allowsHitTesting(false)
		}
	}
}
