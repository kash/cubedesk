import CubeDeskCore
import Foundation

extension SolveIndex {
	mutating func changes(for operation: Operation) -> [Change] {
		switch operation {
		case .createSolve(let payload):
			var solve = payload.solve
			solve.smartTurns = nil
			return [Change(old: self.solve(id: payload.id), new: solve)]
		case .updateSolve(let id, let patch):
			return edit([id]) { $0 = patch.applied(to: $0) }
		case .deleteSolve(let id):
			return remove([id])
		case .moveSolves(let ids, let sessionID):
			return edit(ids) { $0.sessionID = sessionID }
		case .changeEvent(let ids, let eventType):
			return edit(ids) { $0.eventType = eventType }
		case .setPenalty(let ids, let penalty):
			return edit(ids) {
				switch penalty {
				case .none: $0.setFlags(dnf: false, plusTwo: false)
				case .plusTwo: $0.setFlags(dnf: $0.dnf, plusTwo: true)
				case .dnf: $0.setFlags(dnf: true, plusTwo: $0.plusTwo)
				}
			}
		case .deleteSolves(let ids):
			return remove(ids)
		case .deleteSession(let id):
			return solves(SolveFilter(sessionID: id, fromTimerOnly: false)).map { Change(old: $0, new: nil) }
		case .mergeSession(let id, let target):
			return edit(solves(SolveFilter(sessionID: id, fromTimerOnly: false)).map(\.id)) { $0.sessionID = target }
		default:
			return []
		}
	}

	mutating func affectedCount(_ operation: Operation) -> Int {
		switch operation {
		case .moveSolves(let ids, _), .changeEvent(let ids, _), .setPenalty(let ids, _), .deleteSolves(let ids):
			ids.count
		case .deleteSession(let id), .mergeSession(let id, _):
			solves(SolveFilter(sessionID: id, fromTimerOnly: false)).count
		default:
			1
		}
	}

	private func edit(_ ids: [String], _ change: (inout Solve) -> Void) -> [Change] {
		ids.compactMap { id in
			guard let old = solve(id: id) else { return nil }
			var new = old
			change(&new)
			return Change(old: old, new: new)
		}
	}

	private func remove(_ ids: [String]) -> [Change] {
		ids.compactMap { id in solve(id: id).map { Change(old: $0, new: nil) } }
	}
}

extension [Session] {
	func applying(_ operation: Operation) -> [Session] {
		var sessions = self
		switch operation {
		case .createSession(let id, let name, let createdAt):
			sessions.removeAll { $0.id == id }
			sessions.insert(Session(id: id, name: name, createdAt: createdAt), at: 0)
		case .renameSession(let id, let name):
			if let index = sessions.firstIndex(where: { $0.id == id }) { sessions[index].name = name }
		case .reorderSessions(let ids):
			let positions = Dictionary(ids.enumerated().map { ($1, $0) }) { first, _ in first }
			sessions = sessions.enumerated().sorted {
				(positions[$0.element.id] ?? $0.offset, $0.offset) < (positions[$1.element.id] ?? $1.offset, $1.offset)
			}.map(\.element)
		case .deleteSession(let id), .mergeSession(let id, _):
			sessions.removeAll { $0.id == id }
		default:
			return self
		}
		for index in sessions.indices { sessions[index].order = index }
		return sessions
	}
}
