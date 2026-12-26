import Foundation

public struct PasswordRules: Equatable, Sendable {
	public let hasLowercase: Bool
	public let hasUppercase: Bool
	public let hasNumber: Bool
	public let hasMinimumLength: Bool
	public let confirmationMatches: Bool

	public init(_ password: String, confirmation: String? = nil) {
		hasLowercase = password.contains(where: \.isASCIILowercase)
		hasUppercase = password.contains(where: \.isASCIIUppercase)
		hasNumber = password.contains { ("0"..."9").contains($0) }
		hasMinimumLength = password.utf16.count >= 8
		confirmationMatches = confirmation.map { $0 == password && !password.isEmpty } ?? true
	}

	public var isStrong: Bool { problems.isEmpty }

	public var problems: [String] {
		var problems: [String] = []
		if !confirmationMatches { problems.append("Passwords do not match") }
		if !hasLowercase { problems.append("Must contain at least one lowercase letter") }
		if !hasUppercase { problems.append("Must contain at least one capital letter") }
		if !hasNumber { problems.append("Must contain at least one number") }
		if !hasMinimumLength { problems.append("Must contain at least 8 characters") }
		return problems
	}
}

extension Character {
	fileprivate var isASCIILowercase: Bool { ("a"..."z").contains(self) }
	fileprivate var isASCIIUppercase: Bool { ("A"..."Z").contains(self) }
}
