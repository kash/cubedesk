import CubeDeskData

enum PasswordRule: CaseIterable {
	case length, lowercase, capital, number

	var label: String {
		switch self {
		case .length: "8 characters"
		case .lowercase: "lowercase"
		case .capital: "capital"
		case .number: "number"
		}
	}

	func isMet(by rules: PasswordRules) -> Bool {
		switch self {
		case .length: rules.hasMinimumLength
		case .lowercase: rules.hasLowercase
		case .capital: rules.hasUppercase
		case .number: rules.hasNumber
		}
	}
}
