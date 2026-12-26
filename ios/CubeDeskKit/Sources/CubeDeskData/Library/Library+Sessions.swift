import CubeDeskCore
import Foundation

extension Library {
	private static let defaultName = "New Session"

	@discardableResult
	public func createSession(name: String, eventType: String = "333", makeCurrent: Bool = true) -> Session {
		let session = addSession(name: name)
		if makeCurrent { select(session.id, eventType: eventType) }
		return session
	}

	public func switchSession(to id: String) {
		guard let session = session(id: id) else { return }
		select(session.id, eventType: lastEventType(inSession: session.id) ?? "333")
	}

	public func renameSession(_ id: String, to name: String) {
		perform(.renameSession(id: resolved(id), name: name))
	}

	public func reorderSessions(_ ids: [String]) {
		perform(.reorderSessions(ids: ids.map { resolved($0) }))
	}

	public func deleteSession(_ id: String) {
		deleteHiddenSolves()
		let id = resolved(id)
		if currentSession?.id == id {
			if let next = sessions.first(where: { $0.id != id }) {
				switchSession(to: next.id)
			} else {
				createSession(name: Self.defaultName)
			}
		}
		perform(.deleteSession(id: id))
	}

	public func mergeSession(_ id: String, into targetID: String) {
		deleteHiddenSolves()
		let id = resolved(id)
		let targetID = resolved(targetID)
		guard id != targetID, session(id: targetID) != nil else { return }
		let wasCurrent = currentSession?.id == id
		perform(.mergeSession(id: id, into: targetID))
		if wasCurrent { switchSession(to: targetID) }
	}

	@discardableResult
	func ensureCurrentSession() -> Session {
		if let currentSession { return currentSession }
		if let first = sessions.first {
			switchSession(to: first.id)
			return first
		}
		let session = addSession(name: Self.defaultName)
		select(session.id, eventType: nil)
		return session
	}

	private func addSession(name: String) -> Session {
		let name = name.trimmingCharacters(in: .whitespacesAndNewlines)
		let session = Session(name: name.isEmpty ? Self.defaultName : name)
		perform(.createSession(id: session.id, name: session.name, createdAt: session.createdAt))
		return session
	}

	private func select(_ sessionID: String, eventType: String?) {
		settings.update {
			$0.sessionID = sessionID
			if let eventType { $0.eventType = eventType }
		}
	}
}
