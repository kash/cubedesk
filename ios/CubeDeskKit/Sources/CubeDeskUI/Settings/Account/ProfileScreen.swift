import SwiftUI

struct ProfileScreen: View {
	private enum Field {
		case username, email
	}

	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@State private var username = ""
	@State private var email = ""
	@State private var request = AccountRequest()
	@FocusState private var focus: Field?

	var body: some View {
		AccountEditor(
			title: "Username and email", submitTitle: "Save", doneTitle: "Saved",
			isReady: hasChanges || request.isDone, request: request, submit: save
		) {
			LabeledField(title: "Username", text: $username, kind: .username, hasError: request.error?.field == .username)
				.focused($focus, equals: .username)
				.onSubmit { focus = .email }
			LabeledField(
				title: "Email", text: $email, kind: .email, hasError: request.error?.field == .email, submitLabel: .done
			)
			.focused($focus, equals: .email)
			.onSubmit(save)
		} footer: {
			EmptyView()
		}
		.onAppear {
			username = model.account.account?.username ?? ""
			email = model.account.account?.email ?? ""
		}
		.onChange(of: [username, email]) { request.clear() }
	}

	private var hasChanges: Bool {
		let (username, email) = (trimmed(username), trimmed(email))
		if username.isEmpty || email.isEmpty { return false }
		return username != model.account.account?.username || email != model.account.account?.email
	}

	private func save() {
		if !hasChanges { return }
		focus = nil
		request.run { [account = model.account, sync = model.sync, username, email] in
			try await account.updateProfile(username: username, email: email)
			sync.requestSync()
		} then: {
			dismiss()
		}
	}

	private func trimmed(_ text: String) -> String {
		text.trimmingCharacters(in: .whitespacesAndNewlines)
	}
}
