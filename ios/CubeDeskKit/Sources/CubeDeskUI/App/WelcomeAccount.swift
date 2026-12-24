import CubeDeskData

struct WelcomeAccount: WelcomeAccountActions {
	let store: AccountStore

	func signUp(email: String, username: String, password: String) async throws {
		try await describingErrors { try await store.signUp(email: email, username: username, password: password) }
	}

	func logIn(email: String, password: String) async throws {
		try await describingErrors { try await store.logIn(email: email, password: password) }
	}

	func continueAsGuest() async throws {}

	func sendPasswordResetCode(to email: String) async throws {
		try await describingErrors { try await store.sendPasswordResetCode(to: email) }
	}

	func isPasswordResetCodeValid(_ code: String, for email: String) async throws -> Bool {
		do {
			try await store.checkPasswordResetCode(code, email: email)
			return true
		} catch AccountError.invalidCode {
			return false
		} catch {
			throw Self.describe(error)
		}
	}

	func resetPassword(email: String, code: String, newPassword: String) async throws {
		try await describingErrors { try await store.resetPassword(email: email, code: code, newPassword: newPassword) }
	}

	private func describingErrors(_ action: () async throws -> Void) async throws {
		do { try await action() } catch { throw Self.describe(error) }
	}

	private static func describe(_ error: any Error) -> WelcomeAccountError {
		let message = error.localizedDescription
		if case AccountError.weakPassword = error { return WelcomeAccountError(message, field: .password) }
		if case AccountError.invalidCode = error { return WelcomeAccountError(message, field: .code) }
		let lowercased = message.lowercased()
		if lowercased.contains("username") { return WelcomeAccountError(message, field: .username) }
		if lowercased.contains("email") { return WelcomeAccountError(message, field: .email) }
		if lowercased.contains("invalid login") {
			return WelcomeAccountError("That email and password don't match", field: .password)
		}
		return WelcomeAccountError(message)
	}
}
