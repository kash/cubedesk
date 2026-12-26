public struct SolveFilter: Hashable, Sendable {
	public var eventType: String?
	public var sessionID: String?
	public var fromTimerOnly: Bool

	public init(eventType: String? = nil, sessionID: String? = nil, fromTimerOnly: Bool = true) {
		self.eventType = eventType
		self.sessionID = sessionID
		self.fromTimerOnly = fromTimerOnly
	}

	public func matches(_ solve: Solve) -> Bool {
		if fromTimerOnly && !solve.fromTimer { return false }
		if let eventType, solve.eventType != eventType { return false }
		if let sessionID, solve.sessionID != sessionID { return false }
		return true
	}
}
