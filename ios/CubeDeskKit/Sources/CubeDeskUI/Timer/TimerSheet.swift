import CubeDeskCore

enum TimerSheet: Identifiable {
	case sessions, newSession, inspection, shortcuts
	case solve(String)
	case average(title: String, time: Double, solves: [Solve])
	case connectCube
	case connectTimer
	case manageCubes

	var id: String {
		switch self {
		case .sessions: "sessions"
		case .inspection: "inspection"
		case .shortcuts: "shortcuts"
		case .newSession: "newSession"
		case .solve(let id): id
		case .average(let title, _, _): title
		case .connectCube: "connectCube"
		case .connectTimer: "connectTimer"
		case .manageCubes: "manageCubes"
		}
	}
}
