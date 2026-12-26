import CubeDeskData
import SwiftUI

struct PasswordScreen: View {
	private enum Field {
		case current, new
	}

	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@State private var current = ""
	@State private var new = ""
	@State private var request = AccountRequest()
	@State private var isResetting = false
	@FocusState private var focus: Field?

	var body: some View {
		AccountEditor(
			title: "Change password", submitTitle: "Change password", doneTitle: "Password changed",
			isReady: !current.isEmpty && !new.isEmpty, request: request, submit: save
		) {
			LabeledField(
				title: "Current password", text: $current, kind: .password, hasError: request.error?.field == .code
			)
			.focused($focus, equals: .current)
			.onSubmit { focus = .new }
			LabeledField(
				title: "New password", text: $new, kind: .newPassword, hasError: request.error?.field == .password,
				submitLabel: .done
			)
			.focused($focus, equals: .new)
			.onSubmit(save)
			PasswordRulesText(password: new)
		} footer: {
			Button("Forgot your current password?") { isResetting = true }.buttonStyle(.quiet).padding(.leading, -Spacing.m)
		}
		.onAppear { focus = .current }
		.onChange(of: [current, new]) { request.clear() }
		.sheet(isPresented: $isResetting) { AccountSheet(step: .resetEmail) }
	}

	private func save() {
		if current.isEmpty || new.isEmpty { return }
		guard PasswordRules(new).isStrong else {
			request.reject(WelcomeAccountError("Your password needs all four", field: .password))
			return
		}
		focus = nil
		request.run { [account = model.account, current, new] in
			do {
				try await account.changePassword(from: current, to: new)
			} catch APIError.rejected {
				throw WelcomeAccountError("That's not your current password", field: .code)
			}
		} then: {
			dismiss()
		}
	}
}
