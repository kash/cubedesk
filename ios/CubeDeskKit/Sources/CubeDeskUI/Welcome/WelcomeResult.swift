import CubeDeskCore

public struct WelcomeResult: Hashable, Sendable {
	public enum Account: Hashable, Sendable {
		case created, loggedIn, guest
	}

	public let event: EventType
	public let account: Account

	public init(event: EventType, account: Account) {
		self.event = event
		self.account = account
	}
}
