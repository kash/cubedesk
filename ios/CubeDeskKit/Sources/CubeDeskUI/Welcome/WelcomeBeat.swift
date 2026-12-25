enum WelcomeBeat: Hashable {
	case mark
	case invite
	case holding
	case ready
	case solving
	case solved
	case choosing
	case account(AccountStep)
	case leaving

	var takesHold: Bool { self == .mark || self == .invite }

	var isTiming: Bool { self == .holding || self == .ready || self == .solving }

	var isOnColor: Bool { self == .ready || self == .solved }

	var showsForm: Bool {
		if case .account(let step) = self { step != .options } else { false }
	}
}

enum AccountStep: Hashable {
	case options
	case signUp
	case logIn
	case resetEmail
	case resetCode
	case resetPassword
}
