import CubeDeskCore

extension Session {
	var displayName: String { name.isEmpty ? "Untitled session" : name }
}

extension AppModel {
	func summary(of overview: SessionOverview?) -> String {
		guard let overview, let event = overview.eventTypes.first else { return "No solves yet" }
		let name = settings.event(id: event)?.name ?? "Deleted event"
		let others = overview.eventTypes.count - 1
		let events = switch others {
		case 0: name
		case 1: "\(name) and \(settings.event(id: overview.eventTypes[1])?.name ?? "1 more")"
		default: "\(name) and \(others) more"
		}
		return "\(CountText.solves(overview.solveCount)), \(events)"
	}
}
