extension Operation {
	private static let solvePlacement = "solve placement"
	private static let sessionOrder = "session order"
	private static let settings = "settings"
	private static let eventTypes = "event types"
	private static let smartDevices = "smart devices"
	private static let timerBackground = "timer background"

	var changedKeys: Set<String> {
		switch self {
		case .createSolve(let solve): [solve.id]
		case .updateSolve(let id, let patch): patch.session_id == nil ? [id] : [id, Self.solvePlacement]
		case .deleteSolve(let id): [id]
		case .moveSolves(let ids, _): Set(ids).union([Self.solvePlacement])
		case .changeEvent(let ids, _), .setPenalty(let ids, _), .deleteSolves(let ids): Set(ids)
		case .createSession(let id, _, _): [id]
		case .renameSession(let id, _): ["name of \(id)"]
		case .reorderSessions: [Self.sessionOrder]
		case .deleteSession(let id), .mergeSession(let id, _): [id, "name of \(id)"]
		case .updateSettings, .updateQuickStats, .resetSettings: [Self.settings]
		case .createEventType(let id, _, _), .deleteEventType(let id): [id, Self.eventTypes]
		case .createSmartDevice(let id, _, _), .deleteSmartDevice(let id): [id, Self.smartDevices]
		case .renameSmartDevice: [Self.smartDevices]
		case .uploadTimerBackground, .deleteTimerBackground: [Self.timerBackground]
		}
	}

	var requiredKeys: Set<String> {
		switch self {
		case .createSolve(let solve): Set([solve.session_id, solve.event_type, solve.smart_device_id].compactMap { $0 })
		case .updateSolve(_, let patch): Set([patch.session_id, patch.event_type].compactMap { $0 })
		case .moveSolves(_, let sessionID): [sessionID]
		case .changeEvent(_, let eventType): [eventType]
		case .renameSession(let id, _), .renameSmartDevice(let id, _): [id]
		case .reorderSessions(let ids): Set(ids)
		case .deleteSession: [Self.solvePlacement]
		case .mergeSession(_, let target): [target, Self.solvePlacement]
		default: []
		}
	}
}

struct HeldOperations {
	private var changed: Set<String> = []
	private var required: Set<String> = []

	mutating func add(_ operation: Operation) {
		changed.formUnion(operation.changedKeys)
		required.formUnion(operation.requiredKeys)
	}

	func blocks(_ operation: Operation) -> Bool {
		let changes = operation.changedKeys
		return !changed.isDisjoint(with: changes)
			|| !changed.isDisjoint(with: operation.requiredKeys)
			|| !required.isDisjoint(with: changes)
	}
}
