public protocol WelcomeAccountActions: Sendable {
	func signUp(email: String, username: String, password: String) async throws
	func logIn(email: String, password: String) async throws
	func continueAsGuest() async throws
	func sendPasswordResetCode(to email: String) async throws
	func isPasswordResetCodeValid(_ code: String, for email: String) async throws -> Bool
	func resetPassword(email: String, code: String, newPassword: String) async throws
}

public struct WelcomeAccountError: Error, Hashable, Sendable {
	public enum Field: Hashable, Sendable {
		case email, username, password, code
	}

	public let message: String
	public let field: Field?

	public init(_ message: String, field: Field? = nil) {
		self.message = message
		self.field = field
	}
}
