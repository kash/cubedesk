import SwiftUI

struct LogInForm: View {
	private enum Field: Int, Hashable {
		case email, password
	}

	let director: any AccountFlow
	@Bindable var draft: AccountDraft
	var startsAtPassword = false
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
		} footer: {
			HStack {
				Button("Forgot password") { director.openStep(.resetEmail) }
				Spacer()
				Button("Create account") { director.openStep(.signUp) }
			}
			.buttonStyle(.quiet)
			.padding(.horizontal, -Spacing.m)
		}
		.onChange(of: [draft.email, draft.password]) { submission.clear() }
		.task {
			guard await director.waitForPanel() else { return }
			focus = startsAtPassword ? .password : .email
		}
		.onChange(of: focus) { if let focus { director.lookAtField(focus.rawValue) } }
		.onChange(of: submission.error?.field) { _, field in
			if field == .password { focus = .password }
		}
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
