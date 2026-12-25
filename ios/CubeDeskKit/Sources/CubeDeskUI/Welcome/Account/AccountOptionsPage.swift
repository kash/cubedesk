import SwiftUI

struct AccountOptionsPage: View {
	let director: WelcomeDirector

	var body: some View {
		VStack(alignment: .leading, spacing: Spacing.xl) {
			VStack(alignment: .leading, spacing: Spacing.s) {
				WelcomeTitle(text: "Keep every solve")
					.transition(.rise)
				WelcomeDetail(text: "An account saves your times and syncs them with cubedesk.io.")
			}
			VStack(spacing: Spacing.s) {
				Button("Create account") { director.openStep(.signUp) }
					.buttonStyle(.primary)
				ViewThatFits(in: .horizontal) {
					HStack(spacing: 0) {
						logIn
						Spacer(minLength: 0)
						skip
					}
					VStack(alignment: .leading, spacing: 0) {
						logIn
						skip
					}
				}
				.padding(.horizontal, -Spacing.m)
			}
		}
	}

	private var logIn: some View {
		Button("Log in") { director.openStep(.logIn) }
			.buttonStyle(.quiet)
	}

	private var skip: some View {
		Button("Continue without an account") { Task { await director.continueAsGuest() } }
			.buttonStyle(.quiet)
	}
}
