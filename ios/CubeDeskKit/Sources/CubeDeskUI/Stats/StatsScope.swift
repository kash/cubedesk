import CubeDeskCore

struct StatsScope: Equatable {
	enum Event: Hashable {
		case current
		case all
		case only(String)
	}

	var event = Event.current
	var sessionID: String?

	init() {}

	init(_ filter: SolveFilter) {
		event = filter.eventType.map(Event.only) ?? .all
		sessionID = filter.sessionID
	}

	@MainActor
	func filter(in model: AppModel) -> SolveFilter {
		let session = sessionID.flatMap { model.library.session(id: $0)?.id }
		let id: String? =
			switch event {
			case .current: currentEvent(in: model)
			case .all: nil
			case .only(let id): model.settings.event(id: id)?.id
			}
		return SolveFilter(eventType: id, sessionID: session)
	}

	@MainActor
	private func currentEvent(in model: AppModel) -> String? {
		let id = model.settings.currentEvent.id
		return model.library.isLoaded && model.library.count(SolveFilter(eventType: id)) == 0 ? nil : id
	}
}
