import SwiftUI

struct WelcomeOverlay: View {
	let director: WelcomeDirector

	var body: some View {
		ZStack(alignment: .top) {
			if director.page.showsForm, case .account(let step) = director.page {
				AccountFormPage(director: director, step: step)
					.transition(.arrive)
			} else {
				hero
					.transition(.arrive)
			}
			WelcomeBar(director: director)
		}
		.background { holdForAccessibility }
	}

	private var hero: some View {
		VStack(spacing: 0) {
			Color.clear
				.frame(minHeight: 120)
				.allowsHitTesting(false)
				.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { director.layout(.hero, in: $0) }
			ZStack(alignment: .bottomLeading) {
				switch director.page {
				case .choosing:
					WelcomeEventPage(director: director).transition(.arrive)
				case .account:
					AccountOptionsPage(director: director).transition(.arrive)
				case .invite, .holding, .ready, .solving, .solved:
					WelcomeSolvePage(director: director).transition(.rise)
				case .mark, .leaving:
					WelcomeSolvePage(director: director).hidden()
				}
			}
			.frame(maxWidth: 480, alignment: .bottomLeading)
			.padding(.horizontal, Spacing.margin)
			.padding(.bottom, Spacing.xl)
			.layoutPriority(1)
		}
		.padding(.top, ControlHeight.compact + Spacing.s)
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
