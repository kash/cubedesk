import CubeDeskData
import SwiftUI

struct ResetEmailForm: View {
	let director: any AccountFlow
	@Bindable var draft: AccountDraft
	@State private var submission = AccountSubmission()
	@FocusState private var isFocused: Bool

	var body: some View {
		AccountForm(
			title: "Reset your password",
			message: "We'll email you a code.",
			submitTitle: "Send code",
			isReady: !draft.trimmedEmail.isEmpty,
			isBusy: submission.isBusy,
			error: submission.error?.message,
			submit: submit
		) {
			WelcomeField(title: "Email", text: $draft.email, kind: .loginEmail, submitLabel: .send)
				.focused($isFocused)
				.onSubmit(submit)
		} footer: {
			EmptyView()
		}
		.onChange(of: draft.email) { submission.clear() }
		.task {
			guard await director.waitForPanel() else { return }
			isFocused = true
		}
	}

	private func submit() {
		guard !draft.trimmedEmail.isEmpty else { return }
		let email = draft.trimmedEmail
		submission.run(with: director) {
			try await $0.sendPasswordResetCode(to: email)
		} then: {
			director.openStep(.resetCode)
		}
	}
}

struct ResetCodeForm: View {
	let director: any AccountFlow
	@Bindable var draft: AccountDraft
	@State private var submission = AccountSubmission()
	@FocusState private var isFocused: Bool

	var body: some View {
		AccountForm(
			title: "Check your email",
			message: "If \(draft.trimmedEmail) has an account, a code is on its way.",
			submitTitle: "Continue",
			isReady: !draft.trimmedCode.isEmpty,
			isBusy: submission.isBusy,
			error: submission.error?.message,
			submit: submit
		) {
			WelcomeField(title: "Code", text: $draft.code, kind: .code, hasError: submission.error?.field == .code, submitLabel: .continue)
				.focused($isFocused)
				.onSubmit(submit)
		} footer: {
			EmptyView()
		}
		.onChange(of: draft.code) { submission.clear() }
		.task {
			guard await director.waitForPanel() else { return }
			isFocused = true
		}
	}

	private func submit() {
		guard !draft.trimmedCode.isEmpty else { return }
		let (email, code) = (draft.trimmedEmail, draft.trimmedCode)
		submission.run(with: director) {
			guard try await $0.isPasswordResetCodeValid(code, for: email) else {
				throw WelcomeAccountError("That code isn't right. Check the latest email.", field: .code)
			}
		} then: {
			director.openStep(.resetPassword)
		}
	}
}

struct ResetPasswordForm: View {
	let director: any AccountFlow
	@Bindable var draft: AccountDraft
	@State private var submission = AccountSubmission()
	@FocusState private var isFocused: Bool

	var body: some View {
		AccountForm(
			title: "Pick a new password",
			submitTitle: "Save and log in",
			isReady: !draft.newPassword.isEmpty,
			isBusy: submission.isBusy,
			error: submission.error?.message,
			submit: submit
		) {
			WelcomeField(title: "New password", text: $draft.newPassword, kind: .newPassword, hasError: submission.error?.field == .password, submitLabel: .go)
				.focused($isFocused)
				.onSubmit(submit)
			PasswordRulesText(password: draft.newPassword).padding(.top, Spacing.m)
		} footer: {
			EmptyView()
		}
		.onChange(of: draft.newPassword) { submission.clear() }
		.task {
			guard await director.waitForPanel() else { return }
			isFocused = true
		}
	}

	private func submit() {
		guard PasswordRules(draft.newPassword).isStrong else {
			submission.reject("Your password needs all four", field: .password)
			return
		}
		let (email, code, password) = (draft.trimmedEmail, draft.trimmedCode, draft.newPassword)
		submission.run(with: director) {
			try await $0.resetPassword(email: email, code: code, newPassword: password)
		} then: {
			director.finish(.loggedIn)
		}
	}
}
