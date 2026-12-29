import Foundation
import Observation

public enum AccountError: LocalizedError, Equatable {
	case weakPassword([String])
	case invalidCode
	case notLoggedIn

	public var errorDescription: String? {
		switch self {
		case .weakPassword(let problems): problems.joined(separator: ". ")
		case .invalidCode: "Invalid code"
		case .notLoggedIn: "Log in to do this."
		}
	}
}

@MainActor
@Observable
public final class AccountStore {
	public private(set) var account: Account?
	public private(set) var remembered: Account?
	public var hasBeenLoggedOut = false
	@ObservationIgnored public var confirmGuestImport: (@MainActor (Account, Int) async -> Bool)?

	@ObservationIgnored private let client: APIClient
	@ObservationIgnored private let tokens: any SessionTokenStore
	@ObservationIgnored private let openData: @MainActor (Account, _ isNew: Bool) async throws -> Void
	@ObservationIgnored private let closeData: @MainActor (Account, _ deleting: Bool) async throws -> Void
	@ObservationIgnored private let forget: @MainActor () -> Void

	init(
		client: APIClient,
		tokens: any SessionTokenStore,
		openData: @escaping @MainActor (Account, _ isNew: Bool) async throws -> Void,
		closeData: @escaping @MainActor (Account, _ deleting: Bool) async throws -> Void,
		forget: @escaping @MainActor () -> Void
	) {
		self.client = client
		self.tokens = tokens
		self.openData = openData
		self.closeData = closeData
		self.forget = forget
	}

	public var isGuest: Bool { account == nil }

	public func signUp(email: String, username: String, password: String) async throws {
		try requireStrong(PasswordRules(password))
		try await open(
			client.authenticate(
				"user.create",
				["email": trimmed(email), "username": trimmed(username), "password": password]
			),
			isNew: true
		)
	}

	public func logIn(email: String, password: String) async throws {
		try await open(client.authenticate("auth.logIn", ["email": trimmed(email), "password": password]))
	}

	public func logOut() async throws {
		try await logOut(deleting: false)
	}

	private func logOut(deleting: Bool) async throws {
		guard let account else { return }
		try await closeData(account, deleting)
		try tokens.save(nil, for: account.id)
		self.account = nil
	}

	public func deleteAccount() async throws {
		try await authorizedClient().mutate("user.deleteAccount")
		try await logOut(deleting: true)
		forgetRemembered()
	}

	public func updateProfile(username: String, email: String) async throws {
		let username = trimmed(username)
		let email = trimmed(email)
		try await authorizedClient().mutate("user.update", ["username": username, "email": email])
		account?.username = username
		account?.email = email.lowercased()
	}

	public func changePassword(from oldPassword: String, to newPassword: String) async throws {
		try requireStrong(PasswordRules(newPassword))
		try await authorizedClient().mutate(
			"user.updatePassword", ["old_password": oldPassword, "new_password": newPassword]
		)
	}

	public func sendPasswordResetCode(to email: String) async throws {
		try await client.mutate("forgotPassword.sendCode", ["email": trimmed(email)])
	}

	public func checkPasswordResetCode(_ code: String, email: String) async throws {
		let isValid: Bool = try await client.mutate(
			"forgotPassword.checkCode", ["email": trimmed(email), "code": trimmed(code)]
		)
		if !isValid { throw AccountError.invalidCode }
	}

	public func resetPassword(email: String, code: String, newPassword: String) async throws {
		try requireStrong(PasswordRules(newPassword))
		try await open(
			client.authenticate(
				"forgotPassword.updatePassword",
				["email": trimmed(email), "code": trimmed(code), "password": newPassword]
			)
		)
	}

	public func forgetRemembered() {
		remembered = nil
		forget()
	}

	func restore(_ account: Account?) {
		self.account = account
	}

	func remember(_ account: Account?) {
		remembered = account
	}

	func endLogin() {
		guard account != nil else { return }
		account = nil
		hasBeenLoggedOut = true
	}

	private func open(_ authentication: Authentication, isNew: Bool = false) async throws {
		let user: RemoteUser? = try await client.authorized(with: authentication.token).query("user.me")
		guard let user, user.id == authentication.userID else { throw APIError.unauthorized }
		let account = Account(user)
		try tokens.save(authentication.token, for: account.id)
		do {
			try await openData(account, isNew)
		} catch {
			if self.account?.id != account.id { try? tokens.save(nil, for: account.id) }
			throw error
		}
		self.account = account
		hasBeenLoggedOut = false
	}

	private func authorizedClient() throws -> APIClient {
		guard let account, let token = tokens.token(for: account.id) else { throw AccountError.notLoggedIn }
		return client.authorized(with: token)
	}

	private func requireStrong(_ rules: PasswordRules) throws {
		if !rules.isStrong { throw AccountError.weakPassword(rules.problems) }
	}

	private func trimmed(_ text: String) -> String {
		text.trimmingCharacters(in: .whitespacesAndNewlines)
	}
}
