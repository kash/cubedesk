import CubeDeskCore
import Foundation

enum Operation: Codable, Hashable, Sendable {
	case createSolve(SolvePayload)
	case updateSolve(id: String, patch: SolvePatch)
	case deleteSolve(id: String)

	case moveSolves(ids: [String], sessionID: String)
	case changeEvent(ids: [String], eventType: String)
	case setPenalty(ids: [String], penalty: Solve.Penalty)
	case deleteSolves(ids: [String])

	case createSession(id: String, name: String, createdAt: Date)
	case renameSession(id: String, name: String)
	case reorderSessions(ids: [String])
	case deleteSession(id: String)
	case mergeSession(id: String, into: String)

	case updateSettings([String: SettingValue])
	case updateQuickStats([QuickStatBlock])
	case resetSettings
	case createEventType(id: String, name: String, scramble: String)
	case deleteEventType(id: String)

	case createSmartDevice(id: String, name: String, deviceID: String)
	case renameSmartDevice(id: String, name: String)
	case deleteSmartDevice(id: String)

	case uploadTimerBackground(fileName: String)
	case deleteTimerBackground
}

extension Operation {
	enum Kind: String {
		case createSolve, updateSolve, deleteSolve, settings, quickStats, reorderSessions, timerBackground, other
	}

	var kind: Kind {
		switch self {
		case .createSolve: .createSolve
		case .updateSolve: .updateSolve
		case .deleteSolve: .deleteSolve
		case .updateSettings: .settings
		case .updateQuickStats: .quickStats
		case .reorderSessions: .reorderSessions
		case .uploadTimerBackground, .deleteTimerBackground: .timerBackground
		default: .other
		}
	}

	var recordID: String? {
		switch self {
		case .createSolve(let solve): solve.id
		case .updateSolve(let id, _), .deleteSolve(let id): id
		case .createSession(let id, _, _), .createEventType(let id, _, _), .createSmartDevice(let id, _, _): id
		default: nil
		}
	}

	var changesLibrary: Bool {
		switch self {
		case .createSolve, .updateSolve, .deleteSolve, .moveSolves, .changeEvent, .setPenalty, .deleteSolves,
			.createSession, .renameSession, .reorderSessions, .deleteSession, .mergeSession:
			true
		default:
			false
		}
	}

	var isDeletion: Bool {
		switch self {
		case .deleteSolve, .deleteSolves, .deleteSession, .deleteEventType, .deleteSmartDevice, .deleteTimerBackground:
			true
		default:
			false
		}
	}

	func remapped(_ aliases: [String: String]) -> Operation {
		if aliases.isEmpty { return self }
		func current(_ id: String) -> String { aliases[id] ?? id }

		switch self {
		case .createSolve(var solve):
			solve.session_id = solve.session_id.map(current)
			solve.event_type = current(solve.event_type)
			solve.smart_device_id = solve.smart_device_id.map(current)
			return .createSolve(solve)
		case .updateSolve(let id, var patch):
			patch.session_id = patch.session_id.map(current)
			patch.event_type = patch.event_type.map(current)
			return .updateSolve(id: id, patch: patch)
		case .moveSolves(let ids, let sessionID):
			return .moveSolves(ids: ids, sessionID: current(sessionID))
		case .changeEvent(let ids, let eventType):
			return .changeEvent(ids: ids, eventType: current(eventType))
		case .renameSession(let id, let name):
			return .renameSession(id: current(id), name: name)
		case .reorderSessions(let ids):
			return .reorderSessions(ids: ids.map(current))
		case .deleteSession(let id):
			return .deleteSession(id: current(id))
		case .mergeSession(let id, let target):
			return .mergeSession(id: current(id), into: current(target))
		case .updateSettings(var values):
			for name in ["session_id", "event_type"] {
				if case .text(let id) = values[name] { values[name] = .text(current(id)) }
			}
			return .updateSettings(values)
		case .deleteEventType(let id):
			return .deleteEventType(id: current(id))
		case .renameSmartDevice(let id, let name):
			return .renameSmartDevice(id: current(id), name: name)
		case .deleteSmartDevice(let id):
			return .deleteSmartDevice(id: current(id))
		case .deleteSolve, .setPenalty, .deleteSolves, .createSession, .updateQuickStats, .resetSettings,
			.createEventType, .createSmartDevice, .uploadTimerBackground, .deleteTimerBackground:
			return self
		}
	}
}
