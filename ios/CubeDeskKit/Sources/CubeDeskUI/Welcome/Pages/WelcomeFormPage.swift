import SwiftUI

struct WelcomeFormPage: View {
	let director: WelcomeDirector
	let step: AccountStep
	@State private var draft = AccountDraft()

	var body: some View {
		ScrollView {
			ZStack(alignment: .top) {
				switch step {
				case .options, .signUp: SignUpForm(director: director, draft: draft).transition(.swap)
				case .logIn: LogInForm(director: director, draft: draft).transition(.swap)
				case .resetEmail: ResetEmailForm(director: director, draft: draft).transition(.swap)
				case .resetCode: ResetCodeForm(director: director, draft: draft).transition(.swap)
				case .resetPassword: ResetPasswordForm(director: director, draft: draft).transition(.swap)
				}
			}
			.frame(maxWidth: 480)
			.frame(maxWidth: .infinity)
			.padding(.horizontal, Spacing.margin)
			.padding(.bottom, Spacing.m)
		}
		.padding(.top, WelcomeLayout.formCubeHeight + Spacing.l)
		.scrollBounceBehavior(.basedOnSize)
		.scrollIndicators(.hidden)
		.scrollDismissesKeyboard(.interactively)
	}
}
