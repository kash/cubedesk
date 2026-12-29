import SwiftUI

struct LogInForm: View {
	private enum Field: Int, Hashable {
		case email, password
	}

	let director: AccountSheetFlow
	@Bindable var draft: AccountDraft
	let rememberedEmail: String?
	@State private var submission = AccountSubmission()
	@FocusState private var focus: Field?

	var body: some View {
		AccountForm(
			title: "Welcome back",
			submitTitle: "Log in",
			isReady: !draft.trimmedEmail.isEmpty && !draft.password.isEmpty,
			isBusy: submission.isBusy,
			error: submission.error?.message,
			submit: submit
		) {
			WelcomeField(title: "Email", text: $draft.email, kind: .loginEmail, hasError: submission.error?.field == .email)
				.focused($focus, equals: .email)
				.onSubmit { focus = .password }
			WelcomeField(title: "Password", text: $draft.password, kind: .password, hasError: submission.error?.field == .password, submitLabel: .go)
				.focused($focus, equals: .password)
				.onSubmit(submit)
			Button { director.openStep(.resetEmail) } label: {
				Text("Forgot password?")
					.font(.system(.footnote, weight: .medium))
					.foregroundStyle(Palette.secondaryText)
					.frame(minHeight: 28)
					.contentShape(.rect.inset(by: -8))
			}
			.buttonStyle(PressFadeStyle())
			.frame(maxWidth: .infinity, alignment: .trailing)
		} footer: {
			if let rememberedEmail, draft.email == rememberedEmail {
				Button("Use another account", action: useAnother).buttonStyle(.quiet)
			} else {
				Button("Create account") { director.openStep(.signUp) }.buttonStyle(.quiet)
			}
		}
		.onChange(of: [draft.email, draft.password]) { submission.clear() }
		.task {
			focus = draft.trimmedEmail.isEmpty ? .email : .password
		}
		.onChange(of: submission.error?.field) { _, field in
			if field == .password { focus = .password }
		}
	}

	private func useAnother() {
		draft.email = ""
		draft.password = ""
		focus = .email
	}

	private func submit() {
		guard !draft.trimmedEmail.isEmpty, !draft.password.isEmpty else { return }
		focus = nil
		let (email, password) = (draft.trimmedEmail, draft.password)
		submission.run(with: director) {
			try await $0.logIn(email: email, password: password)
		} then: {
			director.finish(.loggedIn)
		}
	}
}
