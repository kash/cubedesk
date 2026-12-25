import SwiftUI

struct AccountFormPage: View {
	let director: WelcomeDirector
	let step: AccountStep
	@State private var draft = AccountDraft()

	var body: some View {
		ScrollView {
			ZStack(alignment: .topLeading) {
				switch step {
				case .options, .signUp: SignUpForm(director: director, draft: draft).transition(.arrive)
				case .logIn: LogInForm(director: director, draft: draft).transition(.arrive)
				case .resetEmail: ResetEmailForm(director: director, draft: draft).transition(.arrive)
				case .resetCode: ResetCodeForm(director: director, draft: draft).transition(.arrive)
				case .resetPassword: ResetPasswordForm(director: director, draft: draft).transition(.arrive)
				}
			}
			.padding(.horizontal, Spacing.margin)
			.padding(.bottom, Spacing.m)
			.frame(maxWidth: 480)
			.frame(maxWidth: .infinity)
			.environment(\.cubeSlotOwner, director)
		}
		.scrollBounceBehavior(.basedOnSize)
		.scrollIndicators(.hidden)
		.scrollDismissesKeyboard(.interactively)
	}
}

extension EnvironmentValues {
	@Entry var cubeSlotOwner: WelcomeDirector?
}
