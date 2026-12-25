import SwiftUI

struct WelcomeSolvePage: View {
	let director: WelcomeDirector

	var body: some View {
		VStack(alignment: .leading, spacing: Spacing.xl) {
			WelcomeTime(director: director)
				.accessibilityHidden(true)
			WelcomeMessage(director: director)
			if director.waitsForContinue, director.beat == .solved {
				Button("Continue", action: director.askForEvent)
					.buttonStyle(.primary)
			}
		}
		.allowsHitTesting(director.waitsForContinue)
	}
}
