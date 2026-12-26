import SwiftUI

struct WelcomeSolvePage: View {
	let director: WelcomeDirector

	var body: some View {
		VStack(spacing: Spacing.xl) {
			ZStack {
				if director.beat == .solved {
					ScrambleNotice(title: "New 3x3 single PB", symbol: "trophy.fill")
						.transition(.opacity)
				} else if let line {
					Text(line)
						.font(.system(.subheadline))
						.foregroundStyle(Palette.secondaryText)
						.id(line)
						.transition(.opacity)
				}
			}
			.frame(minHeight: 30)
			if director.waitsForContinue, director.beat == .solved {
				Button("Continue", action: director.askForEvent)
					.buttonStyle(.primary)
			}
		}
		.frame(maxWidth: .infinity)
		.allowsHitTesting(director.waitsForContinue)
	}

	private var line: String? {
		switch director.beat {
		case .invite: director.releasedEarly ? "Hold until it turns green" : "Touch and hold to start"
		case .ready: "Let go"
		case .solving where director.isCubeSolved: "Tap to stop"
		default: nil
		}
	}
}
