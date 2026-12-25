import CubeDeskCore

enum TimerSheet: Identifiable {
	case events
	case solve(String)
	case average(title: String, time: Double, solves: [Solve])
	case connectCube
	case connectTimer
	case manageCubes

	var id: String {
		switch self {
		case .events: "events"
		case .solve(let id): id
		case .average(let title, _, _): title
		case .connectCube: "connectCube"
		case .connectTimer: "connectTimer"
		case .manageCubes: "manageCubes"
		}
	}
}
