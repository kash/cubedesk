enum AccountStep: Hashable {
	case signUp, logIn, resetEmail, resetCode, resetPassword
}

enum AccountResult {
	case created, loggedIn
}
