import SwiftUI

struct WelcomeAccountPage: View {
	let director: WelcomeDirector

	var body: some View {
		VStack(spacing: Spacing.xl) {
			VStack(spacing: Spacing.s) {
				WelcomeTitle(text: "Keep every solve")
				WelcomeDetail(text: "An account saves your times and syncs them with cubedesk.io.")
					.frame(maxWidth: 270)
			}
			Spacer(minLength: 0)
			VStack(spacing: Spacing.s) {
				Button("Create account") { director.openStep(.signUp) }
					.buttonStyle(.primary)
				Button("Log in") { director.openStep(.logIn) }
					.buttonStyle(.secondary)
				Button("Continue without an account") { Task { await director.continueAsGuest() } }
					.buttonStyle(.quiet)
			}
		}
		.multilineTextAlignment(.center)
	}
}
