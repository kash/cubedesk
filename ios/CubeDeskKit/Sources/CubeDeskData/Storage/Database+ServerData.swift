import CubeDeskCore
import Foundation

struct SyncPosition: Sendable {
	let revision: Int?
	let needsFullDownload: Bool
}

struct ServerDataResult: Sendable {
	enum SolveChange: Sendable {
		case some(changed: [Solve], removed: [String])
		case everything
	}

	let solves: SolveChange
	let sessions: [Session]
	let settings: [String: SettingValue]
	let eventTypes: [EventType]
	let smartDevices: [SmartDevice]
	let aliases: [String: String]
	var matchesServer = true
}

extension Database {
	private static let individualChangeLimit = 2000

	func syncPosition() throws -> SyncPosition {
		SyncPosition(
			revision: try metadata(.revision).flatMap { Int($0) },
			needsFullDownload: try metadata(.needsFullDownload) != nil
		)
	}

	func apply(settings: RemoteSettings, sessions: [RemoteSession]?, keepingSelection: Bool) throws -> ServerDataResult {
		try connection.transaction {
			var values = settings.values
			if keepingSelection {
				values["event_type"] = nil
				values["session_id"] = nil
			}
			try saveSettings(values)
			try connection.run("DELETE FROM event_types")
			for type in settings.eventTypes {
				try apply(.createEventType(id: type.id, name: type.name, scramble: type.scramble))
			}
			for session in sessions ?? [] { try upsert(session) }
			try replayOutbox()
			return try result(.some(changed: [], removed: []))
		}
	}

	func apply(smartDevices: [SmartDevice]) throws -> ServerDataResult {
		try connection.transaction {
			try connection.run("DELETE FROM smart_devices")
			for device in smartDevices {
				try connection.run(
					"""
					INSERT INTO smart_devices (id, name, original_name, device_id, created_at, solve_count)
					VALUES (?, ?, ?, ?, ?, ?)
					""",
					.text(device.id), .text(device.name), .text(device.originalName), .text(device.deviceID),
					SQLiteValue(device.createdAt), SQLiteValue(device.solveCount)
				)
			}
			try replayOutbox()
			return try result(.some(changed: [], removed: []))
		}
	}

	func apply(_ changes: RemoteChanges) throws -> ServerDataResult {
		try connection.transaction {
			let names = try sessionNames()
			let returnedSessions = Set(changes.sessions.map(\.id))
			let returnedSolves = Set(changes.solves.map(\.id))
			let deletedSessions = changes.deletedSessionIds.filter { !returnedSessions.contains($0) }
			var touched = returnedSolves.union(changes.deletedSolveIds)

			for solve in changes.solves { try upsert(solve, with: Self.solveUpsert) }
			for id in changes.deletedSolveIds where !returnedSolves.contains(id) {
				try connection.run("DELETE FROM solves WHERE id = ?", .text(id))
			}
			for id in deletedSessions {
				touched.formUnion(
					try connection.query("SELECT id FROM solves WHERE session_id = ?", .text(id)) { $0.text(0) }
				)
				try apply(.deleteSession(id: id))
			}
			for session in changes.sessions { try upsert(session) }

			try replayOutbox()
			let rescued = try rescueUnsentSolves(names: names)
			try setMetadata(.revision, String(changes.rev))

			var output = try result(rescued ? .everything : solveChange(touched))
			if try !outbox().contains(where: \.operation.changesLibrary) {
				output.matchesServer =
					try solveCount() == changes.solveCount && output.sessions.count == changes.sessionCount
				if !output.matchesServer { try setMetadata(.needsFullDownload, "1") }
			}
			return output
		}
	}

	func beginFullDownload() throws {
		try connection.execute(
			"""
			DROP TABLE IF EXISTS incoming_solves;
			CREATE TABLE incoming_solves AS SELECT * FROM solves WHERE 0;
			CREATE UNIQUE INDEX incoming_solves_id ON incoming_solves (id);
			"""
		)
	}

	func stage(_ solves: [RemoteSolve]) throws {
		try connection.transaction {
			for solve in solves { try upsert(solve, with: Self.incomingSolveUpsert) }
		}
	}

	func finishFullDownload(sessions: [RemoteSession], revision: Int) throws -> ServerDataResult {
		let output = try connection.transaction {
			let names = try sessionNames()
			try connection.run(
				"""
				INSERT INTO solves (\(Self.syncedColumns))
				SELECT \(Self.syncedColumns) FROM incoming_solves WHERE true
				ON CONFLICT (id) DO UPDATE SET \(Self.syncedAssignments)
				"""
			)
			try connection.run("DELETE FROM solves WHERE id NOT IN (SELECT id FROM incoming_solves)")
			try connection.run("DELETE FROM sessions")
			for session in sessions { try upsert(session) }

			try replayOutbox()
			_ = try rescueUnsentSolves(names: names)
			try setMetadata(.revision, String(revision))
			try setMetadata(.needsFullDownload, nil)
			return try result(.everything)
		}
		try connection.run("DROP TABLE incoming_solves")
		return output
	}

	func save(_ details: RemoteSolveDetails) throws {
		let unsentEdits = try connection.query("SELECT id FROM outbox WHERE record_id = ?", .text(details.id)) { $0.int(0) }
		guard unsentEdits.isEmpty else { return }
		try connection.run(
			"""
			UPDATE solves SET notes = ?2, inspection_time = ?3, smart_device_id = ?4, smart_turn_count = ?5, smart_turns = ?6
			WHERE id = ?1
			""",
			.text(details.id), SQLiteValue(details.notes), SQLiteValue(details.inspection_time),
			SQLiteValue(details.smart_device_id), SQLiteValue(details.smart_turn_count), SQLiteValue(details.smart_turns)
		)
	}

	func remap(_ old: String, to new: String, completing entry: OutboxEntry) throws -> ServerDataResult {
		try connection.transaction {
			try complete([entry])
			let touched = try connection.query(
				"SELECT id FROM solves WHERE session_id = ?1 OR event_type = ?1 OR smart_device_id = ?1", .text(old)
			) { $0.text(0) }
			try addAlias(old, new)
			for column in ["session_id", "event_type", "smart_device_id"] {
				try connection.run("UPDATE solves SET \(column) = ? WHERE \(column) = ?", .text(new), .text(old))
			}
			for table in ["sessions", "event_types", "smart_devices"] {
				try connection.run("UPDATE OR IGNORE \(table) SET id = ? WHERE id = ?", .text(new), .text(old))
				try connection.run("DELETE FROM \(table) WHERE id = ?", .text(old))
			}
			try remapSelection()
			try remapOutbox([old: new])
			return try result(solveChange(Set(touched)))
		}
	}

	func result(_ solves: ServerDataResult.SolveChange) throws -> ServerDataResult {
		ServerDataResult(
			solves: solves,
			sessions: try sessions(),
			settings: try settingValues(),
			eventTypes: try eventTypes(),
			smartDevices: try smartDevices(),
			aliases: aliases
		)
	}

	private func solveChange(_ ids: Set<String>) throws -> ServerDataResult.SolveChange {
		if ids.count > Self.individualChangeLimit { return .everything }
		let changed = ids.isEmpty ? [] : try solves(ids: ids)
		return .some(changed: changed, removed: Array(ids.subtracting(changed.map(\.id))))
	}

	private func replayOutbox() throws {
		for entry in try outbox() { try apply(entry.operation) }
	}

	private func rescueUnsentSolves(names: [String: String]) throws -> Bool {
		let lostSessions = try connection.query(
			"""
			SELECT DISTINCT session_id FROM solves
			WHERE id IN (SELECT record_id FROM outbox WHERE kind = 'createSolve')
				AND session_id IS NOT NULL
				AND session_id NOT IN (SELECT id FROM sessions)
			"""
		) { $0.text(0) }

		for lost in lostSessions {
			let replacement = UUID().uuidString.lowercased()
			let creation = Operation.createSession(
				id: replacement, name: names[lost] ?? "Recovered solves", createdAt: .now
			)
			try apply(creation)
			try append(creation, first: true)
			try connection.run(
				"""
				UPDATE solves SET session_id = ? WHERE session_id = ?
					AND id IN (SELECT record_id FROM outbox WHERE kind = 'createSolve')
				""",
				.text(replacement), .text(lost)
			)
			try connection.run("DELETE FROM solves WHERE session_id = ?", .text(lost))
			try addAlias(lost, replacement)
			try remapSelection()
			try remapOutbox([lost: replacement])
		}
		return !lostSessions.isEmpty
	}

	func recreateSession(_ id: String) throws -> ServerDataResult {
		try connection.transaction {
			let names = try sessionNames()
			try connection.run("DELETE FROM sessions WHERE id = ?", .text(id))
			_ = try rescueUnsentSolves(names: names)
			return try result(.everything)
		}
	}

	private func addAlias(_ old: String, _ new: String) throws {
		try connection.run("UPDATE aliases SET new_id = ? WHERE new_id = ?", .text(new), .text(old))
		try connection.run("INSERT OR REPLACE INTO aliases (old_id, new_id) VALUES (?, ?)", .text(old), .text(new))
		for (key, value) in aliases where value == old { aliases[key] = new }
		aliases[old] = new
	}

	private func remapSelection() throws {
		let selection = try settingValues().filter { $0.key == "session_id" || $0.key == "event_type" }
		if case .updateSettings(let values) = Operation.updateSettings(selection).remapped(aliases), values != selection {
			try perform(.updateSettings(values))
		}
	}

	private func sessionNames() throws -> [String: String] {
		Dictionary(uniqueKeysWithValues: try sessions().map { ($0.id, $0.name) })
	}

	private func upsert(_ session: RemoteSession) throws {
		try connection.run(
			"INSERT OR REPLACE INTO sessions (id, name, position, created_at) VALUES (?, ?, ?, ?)",
			.text(session.id), .text(session.name), SQLiteValue(session.order), SQLiteValue(session.session.createdAt)
		)
	}

	private static let syncedColumns = """
		id, time, raw_time, event_type, scramble, session_id, started_at, ended_at, created_at, dnf, plus_two,
		from_timer, bulk, is_smart_cube, trainer_name, training_session_id
		"""

	private static let syncedAssignments = """
		time = excluded.time, raw_time = excluded.raw_time, event_type = excluded.event_type,
		scramble = excluded.scramble, session_id = excluded.session_id, started_at = excluded.started_at,
		ended_at = excluded.ended_at, created_at = excluded.created_at, dnf = excluded.dnf,
		plus_two = excluded.plus_two, from_timer = excluded.from_timer, bulk = excluded.bulk,
		is_smart_cube = excluded.is_smart_cube, trainer_name = excluded.trainer_name,
		training_session_id = excluded.training_session_id
		"""

	private static let solveUpsert = upsert(into: "solves")
	private static let incomingSolveUpsert = upsert(into: "incoming_solves")

	private static func upsert(into table: String) -> String {
		"""
		INSERT INTO \(table) (\(syncedColumns)) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
		ON CONFLICT (id) DO UPDATE SET \(syncedAssignments)
		"""
	}

	private func upsert(_ solve: RemoteSolve, with statement: String) throws {
		try connection.run(
			statement,
			[
				.text(solve.id), .real(solve.time), .real(solve.raw_time ?? max(solve.time, 0)),
				.text(solve.event_type ?? ""), .text(solve.scramble ?? ""), SQLiteValue(solve.session_id),
				SQLiteValue(solve.started_at), SQLiteValue(solve.ended_at),
				SQLiteValue(ServerDate.parse(solve.created_at)), SQLiteValue(solve.dnf), SQLiteValue(solve.plus_two),
				SQLiteValue(solve.from_timer), SQLiteValue(solve.bulk), SQLiteValue(solve.is_smart_cube),
				SQLiteValue(solve.trainer_name), SQLiteValue(solve.training_session_id),
			]
		)
	}
}
