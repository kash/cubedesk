import SwiftUI

struct AccountOptions: View {
	let director: WelcomeDirector

	var body: some View {
		VStack(spacing: Spacing.m) {
			VStack(spacing: Spacing.s) {
				Text("Keep every solve")
					.font(.largeTitle.weight(.semibold))
					.foregroundStyle(Palette.text)
					.accessibilityAddTraits(.isHeader)
				Text("An account saves your times and syncs them with cubedesk.io.")
					.font(.body)
					.foregroundStyle(Palette.secondaryText)
			}
			.multilineTextAlignment(.center)
			.padding(.bottom, Spacing.m)

			Button("Create account") { director.openStep(.signUp) }
				.buttonStyle(.primary)
			Button("Log in") { director.openStep(.logIn) }
				.buttonStyle(.secondary)
			Button("Continue without an account") {
				Task { await director.continueAsGuest() }
			}
			.buttonStyle(.secondary)
		}
	}
}
