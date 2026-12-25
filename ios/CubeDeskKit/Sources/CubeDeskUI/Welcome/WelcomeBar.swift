import SwiftUI

struct WelcomeBar: View {
	let director: WelcomeDirector

	var body: some View {
		HStack(spacing: 0) {
			ZStack(alignment: .leading) {
				if showsBack {
					IconButton("Back", systemImage: "chevron.left", action: director.goBack)
						.transition(.arrive)
				} else if showsBrand {
					Wordmark()
						.fill(Palette.text)
						.frame(width: 21 * Wordmark.aspectRatio, height: 21)
						.accessibilityLabel("CubeDesk")
						.transition(.arrive)
				}
			}
			Spacer(minLength: 0)
			if showsLogIn {
				Button("Log in", action: director.goToLogIn)
					.buttonStyle(.quiet)
					.padding(.trailing, -Spacing.m)
					.transition(.arrive)
			}
		}
		.frame(height: ControlHeight.compact)
		.padding(.horizontal, Spacing.margin)
		.padding(.top, Spacing.xs)
		.dynamicTypeSize(...DynamicTypeSize.xxxLarge)
	}

	private var showsBack: Bool {
		if case .account = director.beat { true } else { false }
	}

	private var showsBrand: Bool { director.beat == .invite || director.beat == .choosing }

	private var showsLogIn: Bool { showsBrand || director.beat == .mark }
}
