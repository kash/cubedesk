public enum SmartTimerEvent: Equatable, Sendable {
	case handsOn
	case handsOff
	case ready
	case running
	case stopped(milliseconds: Int)
	case reset
	case disconnected
}
