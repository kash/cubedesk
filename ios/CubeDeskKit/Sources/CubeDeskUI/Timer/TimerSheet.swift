import CubeDeskCore

enum TimerSheet: Identifiable {
	case sessions, newSession, inspection
	case solve(String)
	case average(title: String, time: Double, solves: [Solve])
	case connectCube
	case connectTimer
	case manageCubes

	var isSolve: Bool {
		if case .solve = self { return true }
		return false
	}

	var id: String {
		switch self {
		case .sessions: "sessions"
		case .inspection: "inspection"
		case .newSession: "newSession"
		case .solve(let id): id
		case .average(let title, _, _): title
		case .connectCube: "connectCube"
		case .connectTimer: "connectTimer"
		case .manageCubes: "manageCubes"
		}
	}
}
