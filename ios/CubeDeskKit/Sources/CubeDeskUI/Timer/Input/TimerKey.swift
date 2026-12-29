enum TimerKey: Equatable, Sendable {
	case space
	case escape
	case keypad(KeypadKey)
	case other
}

enum KeypadKey: Equatable, Hashable, Sendable {
	case digit(Int)
	case delete
	case plusTwo
	case dnf
	case save
}
