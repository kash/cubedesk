import CubeDeskCore
import Foundation

extension SyncEngine {
	func push(_ connection: Connection) async throws {
		let store = connection.store
		var batchesSolves = true
		while true {
			try Task.checkCancellation()
			let batching = batchesSolves
			let entries = try await store.run { try await $0.takeNextEntries(batchingSolves: batching) }
			guard let first = entries.first else { break }

			do {
				if entries.count > 1 {
					try await importSolves(entries, connection)
				} else {
					try await send(first, connection)
				}
			} catch APIError.offline {
				_ = try await store.run { try await $0.returnUnsent(entries) }
				throw APIError.offline
			} catch let error as APIError {
				switch error {
				case .rejected where entries.count > 1, .serverFailure where entries.count > 1:
					batchesSolves = false
				case .rejected, .serverFailure:
					try await resolve(error, first, connection)
				default:
					throw error
				}
			}
		}
		try await updateHashIfNeeded(connection)
	}

	private func importSolves(_ entries: [OutboxEntry], _ connection: Connection) async throws {
		let solves = entries.compactMap { entry -> SolvePayload? in
			if case .createSolve(let solve) = entry.operation { solve } else { nil }
		}
		guard let sessionID = solves.first?.session_id else { return }
		try await connection.client.mutate("demoSolve.import", SolveImport(solves: solves, sessionID: sessionID))
		_ = try await connection.store.run { try await $0.completeImport(entries, into: sessionID) }
	}

	private func send(_ entry: OutboxEntry, _ connection: Connection) async throws {
		let client = connection.client
		switch entry.operation {
		case .createSolve(let solve):
			try await client.mutate("solve.create", solve)
		case .updateSolve(let id, let patch):
			try await client.mutate("solve.update", SolveUpdate(id: id, input: patch))
		case .deleteSolve(let id):
			try await client.mutate("solve.delete", ["id": id])
		case .moveSolves(let ids, let sessionID):
			try await client.mutate("bulkActions.moveSolvesToSession", BulkChange(solveIds: ids, sessionId: sessionID))
		case .changeEvent(let ids, let eventType):
			try await client.mutate("bulkActions.updateEventType", BulkChange(solveIds: ids, eventType: eventType))
		case .setPenalty(let ids, let penalty):
			let action =
				switch penalty {
				case .none: "okSolves"
				case .plusTwo: "plusTwoSolves"
				case .dnf: "dnfSolves"
				}
			try await client.mutate("bulkActions.\(action)", BulkChange(solveIds: ids))
		case .deleteSolves(let ids):
			try await client.mutate("bulkActions.deleteSolves", BulkChange(solveIds: ids))
		case .createSession(let id, let name, _):
			let savedID = try await createSession(id, name, entry, connection)
			if savedID != id { return try await remap(id, to: savedID, entry, connection) }
		case .renameSession(let id, let name):
			try await client.mutate("session.update", SessionUpdate(id: id, data: .init(name: name)))
		case .reorderSessions(let ids):
			try await client.mutate("session.reorder", ["ids": ids])
		case .deleteSession(let id):
			try await client.mutate("session.delete", ["id": id])
		case .mergeSession(let id, let target):
			try await client.mutate("session.merge", ["oldSessionId": id, "newSessionId": target])
		case .updateSettings(let values):
			try await client.mutate("setting.set", values.filter { $0.value != .null })
		case .updateQuickStats(let blocks):
			try await client.mutate("stats.updateModuleBlocks", ["blocks": blocks])
		case .resetSettings:
			try await client.mutate("setting.reset")
		case .createEventType(let id, let name, let scramble):
			let created: RemoteID = try await client.mutate("customEventType.create", ["name": name, "scramble": scramble])
			return try await remap(id, to: created.id, entry, connection)
		case .deleteEventType(let id):
			try await client.mutate("customEventType.delete", ["id": id])
		case .createSmartDevice(let id, let name, let deviceID):
			let devices: [RemoteSmartDevice] = try await client.query("smartDevice.list")
			if let known = devices.first(where: { $0.device_id == deviceID }) {
				return try await remap(id, to: known.id, entry, connection)
			}
			let created: RemoteID = try await client.mutate(
				"smartDevice.create", ["originalName": name, "deviceId": deviceID]
			)
			return try await remap(id, to: created.id, entry, connection)
		case .renameSmartDevice(let id, let name):
			try await client.mutate("smartDevice.rename", ["id": id, "name": name])
		case .deleteSmartDevice(let id):
			try await client.mutate("smartDevice.delete", ["id": id])
		case .uploadTimerBackground(let fileName):
			if let data = await hooks?.readTimerBackground(fileName) {
				let saved: RemoteUser.TimerBackground? = try await client.mutate(
					"timerBackground.upload", ["fileName": fileName, "data": data.base64EncodedString()]
				)
				_ = try await connection.store.run { try await $0.setMetadata(.backgroundPath, saved?.storage_path) }
			}
		case .deleteTimerBackground:
			try await client.mutate("timerBackground.delete")
		}
		_ = try await connection.store.run { try await $0.complete([entry]) }
	}

	private func createSession(
		_ id: String,
		_ name: String,
		_ entry: OutboxEntry,
		_ connection: Connection
	) async throws -> String {
		if entry.attempts > 0 {
			let saved: [RemoteSession] = try await connection.client.query("session.list")
			if saved.contains(where: { $0.id == id }) { return id }
			let known = Set(try await connection.store.database.sessions().map(\.id))
			let earliest = entry.createdAt.addingTimeInterval(-600)
			let arrived = saved.first {
				$0.name == name && !known.contains($0.id) && $0.session.createdAt >= earliest
			}
			if let arrived { return arrived.id }
		}
		let created: RemoteID = try await connection.client.mutate("session.create", ["id": id, "name": name])
		return created.id
	}

	private func resolve(_ error: APIError, _ entry: OutboxEntry, _ connection: Connection) async throws {
		let store = connection.store
		let message = error.localizedDescription

		if case .createSolve(let solve) = entry.operation, try await isSaved(solve.id, connection) {
			_ = try await store.run { try await $0.complete([entry]) }
			return
		}
		guard case .rejected(let code, _) = error else {
			_ = try await store.run { try await $0.recordFailure(entry, error: message) }
			throw error
		}

		switch entry.operation {
		case .createSolve(let solve) where code == "NOT_FOUND":
			try await recover(solve, entry, connection)
		case .createSolve, .createSession:
			_ = try await store.run { try await $0.setAside(entry, error: message) }
		case .createEventType(let id, let name, _):
			let settings: RemoteSettings = try await connection.client.query("setting.get")
			if let known = settings.eventTypes.first(where: { $0.name == name }) {
				try await remap(id, to: known.id, entry, connection)
			} else {
				_ = try await store.run { try await $0.complete([entry], rejected: true) }
			}
		default:
			let rejected = !entry.operation.isDeletion
			_ = try await store.run { try await $0.complete([entry], rejected: rejected) }
		}
	}

	private func isSaved(_ solveID: String, _ connection: Connection) async throws -> Bool {
		do {
			let saved: RemoteOwnedRecord = try await connection.client.query("solve.get", ["id": solveID])
			return saved.user_id == connection.accountID
		} catch APIError.rejected {
			return false
		}
	}

	private func recover(_ solve: SolvePayload, _ entry: OutboxEntry, _ connection: Connection) async throws {
		let sessions: [RemoteSession] = try await connection.client.query("session.list")
		if sessions.contains(where: { $0.id == solve.session_id }) {
			if solve.smart_device_id != nil {
				_ = try await connection.store.run { try await $0.removeSmartDevice(from: entry) }
			} else {
				let message = APIError.serverFailure(message: "").localizedDescription
				_ = try await connection.store.run { try await $0.setAside(entry, error: message) }
			}
			return
		}
		_ = try await connection.store.run {
			try await $0.recoverCreate(entry)
		} then: { [hooks] result in
			if let result { hooks?.publish(result) }
		}
	}

	private func remap(_ old: String, to new: String, _ entry: OutboxEntry, _ connection: Connection) async throws {
		_ = try await connection.store.run {
			try await $0.remap(old, to: new, completing: entry)
		} then: { [hooks] result in
			hooks?.publish(result)
		}
	}

	private func updateHashIfNeeded(_ connection: Connection) async throws {
		guard try await connection.store.run({ try await $0.metadata(.needsHashUpdate) }) != nil else { return }
		try await connection.client.mutate("user.updateOfflineHash", ["hash": UUID().uuidString.lowercased()])
		_ = try await connection.store.run { try await $0.setMetadata(.needsHashUpdate, nil) }
	}
}

private struct SolveUpdate: Encodable {
	let id: String
	let input: SolvePatch
}

private struct BulkChange: Encodable {
	let solveIds: [String]
	var sessionId: String?
	var eventType: String?
}

private struct SessionUpdate: Encodable {
	struct Changes: Encodable {
		let name: String
	}

	let id: String
	let data: Changes
}

private struct SolveImport: Encodable {
	struct Destination: Encodable {
		let kind = "existing"
		let sessionId: String
	}

	struct ImportedSolve: Encodable {
		let solve: SolvePayload

		enum Key: String, CodingKey {
			case id, raw_time, event_type, scramble, started_at, ended_at, dnf, plus_two, notes, inspection_time
			case is_smart_cube, smart_turns, smart_turn_count
		}

		func encode(to encoder: any Encoder) throws {
			var container = encoder.container(keyedBy: Key.self)
			try container.encode(solve.id, forKey: .id)
			try container.encode(solve.raw_time, forKey: .raw_time)
			try container.encode(solve.event_type, forKey: .event_type)
			try container.encode(solve.scramble, forKey: .scramble)
			try container.encode(solve.started_at, forKey: .started_at)
			try container.encode(solve.ended_at, forKey: .ended_at)
			try container.encode(solve.dnf, forKey: .dnf)
			try container.encode(solve.plus_two, forKey: .plus_two)
			try container.encode(solve.notes, forKey: .notes)
			try container.encode(solve.inspection_time, forKey: .inspection_time)
			try container.encode(solve.is_smart_cube, forKey: .is_smart_cube)
			try container.encode(solve.smart_turns, forKey: .smart_turns)
			try container.encode(solve.smart_turn_count, forKey: .smart_turn_count)
		}
	}

	let solves: [ImportedSolve]
	let destination: Destination

	init(solves: [SolvePayload], sessionID: String) {
		self.solves = solves.map(ImportedSolve.init)
		destination = Destination(sessionId: sessionID)
	}
}
