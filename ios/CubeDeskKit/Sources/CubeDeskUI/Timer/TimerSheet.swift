import CubeDeskCore

enum TimerSheet: Identifiable {
	case events
	case sessions
	case editScramble
	case previewScramble
	case solve(String)
	case average(title: String, time: Double, solves: [Solve])
	case customizeStats
	case connectCube
	case connectTimer
	case manageCubes

	var id: String {
		switch self {
		case .events: "events"
		case .sessions: "sessions"
		case .editScramble: "editScramble"
		case .previewScramble: "previewScramble"
		case .solve(let id): id
		case .average(let title, _, _): title
		case .customizeStats: "customizeStats"
		case .connectCube: "connectCube"
		case .connectTimer: "connectTimer"
		case .manageCubes: "manageCubes"
		}
	}
}
