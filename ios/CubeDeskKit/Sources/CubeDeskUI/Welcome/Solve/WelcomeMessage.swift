import SwiftUI

struct WelcomeMessage: View {
	let director: WelcomeDirector

	var body: some View {
		ZStack(alignment: .topLeading) {
			VStack(alignment: .leading, spacing: 6) {
				WelcomeTitle(text: " ")
				WelcomeDetail(text: " ")
			}
			.hidden()
			.accessibilityHidden(true)
			VStack(alignment: .leading, spacing: 6) {
				WelcomeTitle(text: title, color: titleColor)
				if let detail {
					WelcomeDetail(text: detail, color: isOnColor ? Palette.onAccent.opacity(0.66) : Palette.secondaryText)
				}
			}
			.id(title)
			.transition(director.beat == .solved || director.beat == .invite ? .rise : .opacity)
		}
		.lineLimit(1)
	}

	private var isOnColor: Bool { director.beat.isOnColor }

	private var titleColor: Color {
		if isOnColor { return Palette.onAccent }
		return director.beat == .solving && !director.isCubeSolved ? Palette.secondaryText : Palette.text
	}

	private var title: String {
		switch director.beat {
		case .holding: "Keep holding"
		case .ready: "Let go"
		case .solving: "Tap to stop"
		case .solved: "Your first personal best"
		default: director.releasedEarly ? "Hold a little longer" : "Hold anywhere"
		}
	}

	private var detail: String? {
		switch director.beat {
		case .invite, .holding: "Let go when it turns green"
		case .solved: "Every new best turns gold"
		default: nil
		}
	}
}
