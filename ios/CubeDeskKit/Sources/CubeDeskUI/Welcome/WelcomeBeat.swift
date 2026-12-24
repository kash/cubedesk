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

	var takesHold: Bool {
		switch self {
		case .mark, .invite, .holding, .ready: true
		default: false
		}
	}

	var showsTimer: Bool {
		switch self {
		case .holding, .ready, .solving, .solved: true
		default: false
		}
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
