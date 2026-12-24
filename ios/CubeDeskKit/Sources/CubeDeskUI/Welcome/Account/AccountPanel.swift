import SwiftUI

struct AccountPanel: View {
	let director: WelcomeDirector
	let step: AccountStep
	@State private var draft = AccountDraft()

	var body: some View {
		ZStack(alignment: .bottom) {
			switch step {
			case .options: AccountOptions(director: director).transition(.settle)
			case .signUp: SignUpForm(director: director, draft: draft).transition(.settle)
			case .logIn: LogInForm(director: director, draft: draft).transition(.settle)
			case .resetEmail: ResetEmailForm(director: director, draft: draft).transition(.settle)
			case .resetCode: ResetCodeForm(director: director, draft: draft).transition(.settle)
			case .resetPassword: ResetPasswordForm(director: director, draft: draft).transition(.settle)
			}
		}
	}
}
