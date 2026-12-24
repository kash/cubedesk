import Foundation

public struct MockWelcomeAccount: WelcomeAccountActions {
	private let delay: Duration

	public init(delay: Duration = .seconds(1.2)) {
		self.delay = delay
	}

	public func signUp(email: String, username: String, password: String) async throws {
		try await Task.sleep(for: delay)
		if username.lowercased() == "taken" {
			throw WelcomeAccountError("That username is taken", field: .username)
		}
	}

	public func logIn(email: String, password: String) async throws {
		try await Task.sleep(for: delay)
		if password == "wrong" {
			throw WelcomeAccountError("That email and password don't match", field: .password)
		}
	}

	public func continueAsGuest() async throws {}

	public func sendPasswordResetCode(to email: String) async throws {
		try await Task.sleep(for: delay)
	}

	public func isPasswordResetCodeValid(_ code: String, for email: String) async throws -> Bool {
		try await Task.sleep(for: delay)
		return code != "000000"
	}

	public func resetPassword(email: String, code: String, newPassword: String) async throws {
		try await Task.sleep(for: delay)
	}
}
