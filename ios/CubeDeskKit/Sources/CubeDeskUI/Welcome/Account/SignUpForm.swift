import CubeDeskData
import SwiftUI

struct SignUpForm: View {
	private enum Field: Int, Hashable {
		case email, username, password
	}

	let director: any AccountFlow
	@Bindable var draft: AccountDraft
	@State private var submission = AccountSubmission()
	@FocusState private var focus: Field?

	var body: some View {
		AccountForm(
			title: "Create your account",
			submitTitle: "Create account",
			isReady: !draft.trimmedEmail.isEmpty && !draft.trimmedUsername.isEmpty && !draft.password.isEmpty,
			isBusy: submission.isBusy,
			error: submission.error?.message,
			submit: submit
		) {
			WelcomeField(title: "Email", text: $draft.email, kind: .email, hasError: submission.error?.field == .email)
				.focused($focus, equals: .email)
				.onSubmit { focus = .username }
			WelcomeField(title: "Username", text: $draft.username, kind: .username, hasError: submission.error?.field == .username)
				.focused($focus, equals: .username)
				.onSubmit { focus = .password }
			WelcomeField(title: "Password", text: $draft.password, kind: .newPassword, hasError: submission.error?.field == .password, submitLabel: .go)
				.focused($focus, equals: .password)
				.onSubmit(submit)
			if focus == .password || !draft.password.isEmpty {
				PasswordRulesText(password: draft.password).transition(.opacity)
			}
		} footer: {
			Text("By signing up, you agree to the [Terms](https://www.cubedesk.io/terms) and [Privacy Policy](https://www.cubedesk.io/privacy).")
				.font(.footnote)
				.foregroundStyle(Palette.secondaryText)
				.tint(Palette.text)
		}
		.animation(Motion.snappy, value: focus)
		.onChange(of: [draft.email, draft.username, draft.password]) { submission.clear() }
		.task {
			guard await director.waitForPanel() else { return }
			focus = .email
		}
		.onChange(of: focus) { if let focus { director.lookAtField(focus.rawValue) } }
		.onChange(of: submission.error?.field) { _, field in
			switch field {
			case .email: focus = .email
			case .username: focus = .username
			case .password: focus = .password
			case .code, nil: break
			}
		}
	}

	private func submit() {
		guard PasswordRules(draft.password).isStrong else {
			submission.reject("Your password needs all four", field: .password)
			return
		}
		focus = nil
		let (email, username, password) = (draft.trimmedEmail, draft.trimmedUsername, draft.password)
		submission.run(with: director) {
			try await $0.signUp(email: email, username: username, password: password)
		} then: {
			director.finish(.created)
		}
	}
}
