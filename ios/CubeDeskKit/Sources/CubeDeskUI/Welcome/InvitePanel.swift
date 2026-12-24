import SwiftUI

struct InvitePanel: View {
	let director: WelcomeDirector
	let beat: WelcomeBeat

	var body: some View {
		VStack(spacing: Spacing.xl) {
			ZStack {
				if beat.showsTimer {
					WelcomeTimerText(director: director, beat: beat)
						.transition(.settle)
				} else {
					headline.transition(.settle)
				}
			}
			.frame(minHeight: 108)

			ZStack {
				if beat == .solved {
					afterword.transition(.settle)
				} else if beat != .solving {
					HoldHint(beat: beat).transition(.settle)
				}
			}
			.frame(minHeight: 72)
		}
		.multilineTextAlignment(.center)
		.padding(.bottom, Spacing.xl)
	}

	private var headline: some View {
		VStack(spacing: Spacing.s) {
			Text("Ready when you are")
				.font(.largeTitle.weight(.semibold))
				.foregroundStyle(Palette.text)
			Text(director.releasedEarly ? "Hold until it turns green, then let go" : "Press and hold anywhere")
				.font(.body)
				.foregroundStyle(Palette.secondaryText)
				.contentTransition(.opacity)
		}
	}

	@ViewBuilder
	private var afterword: some View {
		if director.waitsForContinue {
			Button("Continue", action: director.askForEvent).buttonStyle(.primary)
		} else {
			Text("Hold, let go, solve. That's it.")
				.font(.body)
				.foregroundStyle(Palette.secondaryText)
		}
	}
}
