public struct SolveFilter: Hashable, Sendable {
	package enum Practice: Hashable, Sendable {
		case algorithm(String)
		case session(String)

		package func matches(_ solve: Solve) -> Bool {
			switch self {
			case .algorithm(let id): solve.trainerName == id
			case .session(let id): solve.trainingSessionID == id
			}
		}
	}

	public var eventType: String?
	public var sessionID: String?
	public var fromTimerOnly: Bool
	package private(set) var practice: Practice?

	public init(eventType: String? = nil, sessionID: String? = nil, fromTimerOnly: Bool = true) {
		self.eventType = eventType
		self.sessionID = sessionID
		self.fromTimerOnly = fromTimerOnly
	}

	public static func trainer(caseID: String) -> Self {
		var filter = Self(fromTimerOnly: false)
		filter.practice = .algorithm(caseID)
		return filter
	}

	public static func training(sessionID: String) -> Self {
		var filter = Self(fromTimerOnly: false)
		filter.practice = .session(sessionID)
		return filter
	}

	public func matches(_ solve: Solve) -> Bool {
		if let practice { return practice.matches(solve) }
		if fromTimerOnly && !solve.fromTimer { return false }
		if let eventType, solve.eventType != eventType { return false }
		if let sessionID, solve.sessionID != sessionID { return false }
		return true
	}
}
