import CubeDeskCore
import Foundation

extension Database {
	func perform(_ operation: Operation) throws {
		let operation = operation.remapped(aliases)
		try connection.transaction {
			try apply(operation)
			if recordsChanges { try enqueue(operation) }
		}
	}

	func apply(_ operation: Operation) throws {
		switch operation {
		case .createSolve(let solve):
			try insert(solve)
		case .updateSolve(let id, let patch):
			try update(id, with: patch)
		case .deleteSolve(let id):
			try connection.run("DELETE FROM solves WHERE id = ?", .text(id))
		case .moveSolves(let ids, let sessionID):
			try updateSolves(ids, set: "session_id = ?2", .text(sessionID))
		case .changeEvent(let ids, let eventType):
			try updateSolves(ids, set: "event_type = ?2", .text(eventType))
		case .setPenalty(let ids, .none):
			try updateSolves(ids, set: "dnf = 0, plus_two = 0, time = raw_time")
		case .setPenalty(let ids, .plusTwo):
			try updateSolves(ids, set: "plus_two = 1, time = CASE WHEN dnf THEN -1 ELSE raw_time + 2 END")
		case .setPenalty(let ids, .dnf):
			try updateSolves(ids, set: "dnf = 1, time = -1")
		case .deleteSolves(let ids):
			try connection.run(
				"DELETE FROM solves WHERE id IN (SELECT value FROM json_each(?))", .text(try jsonList(ids))
			)
		case .createSession(let id, let name, let createdAt):
			try connection.run(
				"""
				INSERT INTO sessions (id, name, position, created_at) VALUES (?, ?, -1, ?)
				ON CONFLICT (id) DO UPDATE SET name = excluded.name
				""",
				.text(id), .text(name), SQLiteValue(createdAt)
			)
			try renumberSessions()
		case .renameSession(let id, let name):
			try connection.run("UPDATE sessions SET name = ? WHERE id = ?", .text(name), .text(id))
		case .reorderSessions(let ids):
			for (index, id) in ids.enumerated() {
				try connection.run("UPDATE sessions SET position = ? WHERE id = ?", SQLiteValue(index), .text(id))
			}
		case .deleteSession(let id):
			try connection.run("DELETE FROM solves WHERE session_id = ?", .text(id))
			try connection.run("DELETE FROM sessions WHERE id = ?", .text(id))
			try renumberSessions()
		case .mergeSession(let id, let target):
			try connection.run("UPDATE solves SET session_id = ? WHERE session_id = ?", .text(target), .text(id))
			try connection.run("DELETE FROM sessions WHERE id = ?", .text(id))
			try renumberSessions()
		case .updateSettings(let values):
			try saveSettings(values)
		case .updateQuickStats(let blocks):
			let json = try JSONEncoder().encode(QuickStatsModule(blocks: blocks))
			try saveSettings([SyncedSetting.quickStatsName: .text(String(decoding: json, as: UTF8.self))])
		case .resetSettings:
			try connection.run("DELETE FROM settings WHERE key != 'session_id'")
		case .createEventType(let id, let name, let scramble):
			try connection.run(
				"INSERT OR REPLACE INTO event_types (id, name, scramble) VALUES (?, ?, ?)",
				.text(id), .text(name), .text(scramble)
			)
		case .deleteEventType(let id):
			try connection.run("DELETE FROM event_types WHERE id = ?", .text(id))
		case .createSmartDevice(let id, let name, let deviceID):
			try connection.run(
				"""
				INSERT OR IGNORE INTO smart_devices (id, name, original_name, device_id, created_at, solve_count)
				VALUES (?1, ?2, ?2, ?3, ?4, 0)
				""",
				.text(id), .text(name), .text(deviceID), SQLiteValue(Date.now)
			)
		case .renameSmartDevice(let id, let name):
			try connection.run("UPDATE smart_devices SET name = ? WHERE id = ?", .text(name), .text(id))
		case .deleteSmartDevice(let id):
			try connection.run("DELETE FROM smart_devices WHERE id = ?", .text(id))
			try connection.run("UPDATE solves SET smart_device_id = NULL WHERE smart_device_id = ?", .text(id))
		case .uploadTimerBackground(let fileName):
			try setMetadata(.backgroundFile, fileName)
		case .deleteTimerBackground:
			try setMetadata(.backgroundFile, nil)
			try setMetadata(.backgroundPath, nil)
		}
	}

	func saveSettings(_ values: [String: SettingValue]) throws {
		let encoder = JSONEncoder()
		for (key, value) in values {
			let json = String(decoding: try encoder.encode(value), as: UTF8.self)
			try connection.run("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", .text(key), .text(json))
		}
	}

	func insert(_ solves: [SolvePayload]) throws {
		try connection.transaction {
			for solve in solves { try insert(solve) }
		}
	}

	private func insert(_ solve: SolvePayload) throws {
		try connection.run(
			"""
			INSERT OR REPLACE INTO solves (
				id, time, raw_time, event_type, scramble, session_id, started_at, ended_at, created_at, dnf, plus_two,
				from_timer, bulk, is_smart_cube, notes, inspection_time, smart_device_id, smart_turn_count, smart_turns
			) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8, ?9, ?10, ?11, 0, ?12, ?13, ?14, ?15, ?16, ?17)
			""",
			[
				.text(solve.id), .real(solve.time), .real(solve.raw_time), .text(solve.event_type), .text(solve.scramble),
				SQLiteValue(solve.session_id), .integer(solve.started_at), .integer(solve.ended_at), SQLiteValue(solve.dnf),
				SQLiteValue(solve.plus_two), SQLiteValue(solve.session_id != nil), SQLiteValue(solve.is_smart_cube),
				SQLiteValue(solve.notes), SQLiteValue(solve.inspection_time), SQLiteValue(solve.smart_device_id),
				SQLiteValue(solve.smart_turn_count), SQLiteValue(solve.smart_turns),
			]
		)
	}

	private func update(_ id: String, with patch: SolvePatch) throws {
		try connection.run(
			"""
			UPDATE solves SET
				time = COALESCE(?2, time),
				raw_time = COALESCE(?3, raw_time),
				event_type = COALESCE(?4, event_type),
				scramble = COALESCE(?5, scramble),
				session_id = COALESCE(?6, session_id),
				dnf = COALESCE(?7, dnf),
				plus_two = COALESCE(?8, plus_two),
				notes = COALESCE(?9, notes)
			WHERE id = ?1
			""",
			.text(id), SQLiteValue(patch.time), SQLiteValue(patch.raw_time), SQLiteValue(patch.event_type),
			SQLiteValue(patch.scramble), SQLiteValue(patch.session_id), SQLiteValue(patch.dnf),
			SQLiteValue(patch.plus_two), SQLiteValue(patch.notes)
		)
	}

	private func updateSolves(_ ids: [String], set assignments: String, _ value: SQLiteValue...) throws {
		try connection.run(
			"UPDATE solves SET \(assignments) WHERE id IN (SELECT value FROM json_each(?1))",
			[.text(try jsonList(ids))] + value
		)
	}

	func renumberSessions() throws {
		let ids = try sessions().map(\.id)
		for (index, id) in ids.enumerated() {
			try connection.run("UPDATE sessions SET position = ? WHERE id = ?", SQLiteValue(index), .text(id))
		}
	}
}
