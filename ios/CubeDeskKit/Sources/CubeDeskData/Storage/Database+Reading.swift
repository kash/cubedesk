import CubeDeskCore
import Foundation

struct StoredData: Sendable {
	let sessions: [Session]
	let settings: [String: SettingValue]
	let eventTypes: [EventType]
	let smartDevices: [SmartDevice]
	let timerBackground: String?
	let account: Account?
}

extension Database {
	func storedData() throws -> StoredData {
		StoredData(
			sessions: try sessions(),
			settings: try settingValues(),
			eventTypes: try eventTypes(),
			smartDevices: try smartDevices(),
			timerBackground: try metadata(.backgroundFile),
			account: try metadata(.account).flatMap { try? JSONDecoder().decode(Account.self, from: Data($0.utf8)) }
		)
	}

	private static let solveColumns = """
		id, time, raw_time, event_type, scramble, session_id, started_at, ended_at, created_at, dnf, plus_two,
		from_timer, bulk, is_smart_cube, trainer_name, training_session_id, notes, inspection_time, smart_device_id,
		smart_turn_count
		"""

	func allSolves() throws -> [Solve] {
		var reader = SolveRowReader()
		return try connection.query("SELECT \(Self.solveColumns) FROM solves") { reader.read($0) }
	}

	func newestSolves(sessionID: String, eventType: String, limit: Int) throws -> [Solve] {
		var reader = SolveRowReader()
		return try connection.query(
			"""
			SELECT \(Self.solveColumns) FROM solves WHERE session_id = ? AND event_type = ?
			ORDER BY started_at DESC LIMIT ?
			""",
			.text(sessionID), .text(eventType), .integer(Int64(limit))
		) { reader.read($0) }
	}

	func solves(ids: some Collection<String>) throws -> [Solve] {
		var reader = SolveRowReader()
		return try connection.query(
			"SELECT \(Self.solveColumns) FROM solves WHERE id IN (SELECT value FROM json_each(?))",
			.text(try jsonList(ids))
		) { reader.read($0) }
	}

	func payloads() throws -> [SolvePayload] {
		var reader = SolveRowReader()
		return try connection.query(
			"SELECT \(Self.solveColumns), smart_turns FROM solves ORDER BY started_at, rowid"
		) { reader.readPayload($0) }
	}

	func payload(ofSolve id: String) throws -> SolvePayload? {
		var reader = SolveRowReader()
		return try connection.query(
			"SELECT \(Self.solveColumns), smart_turns FROM solves WHERE id = ?", .text(id)
		) { reader.readPayload($0) }.first
	}

	func solveCount() throws -> Int {
		try connection.query("SELECT COUNT(*) FROM solves") { $0.int(0) }.first ?? 0
	}

	func sessions() throws -> [Session] {
		try connection.query(
			"SELECT id, name, position, created_at FROM sessions ORDER BY position, created_at DESC, id"
		) {
			Session(id: $0.text(0), name: $0.text(1), order: $0.int(2), createdAt: $0.date(3) ?? .now)
		}
	}

	func settingValues() throws -> [String: SettingValue] {
		let decoder = JSONDecoder()
		let rows = try connection.query("SELECT key, value FROM settings") { ($0.text(0), $0.text(1)) }
		return rows.reduce(into: [:]) { values, row in
			values[row.0] = try? decoder.decode(SettingValue.self, from: Data(row.1.utf8))
		}
	}

	func eventTypes() throws -> [EventType] {
		try connection.query("SELECT id, name, scramble FROM event_types ORDER BY rowid") {
			EventType(id: $0.text(0), name: $0.text(1), scramble: $0.text(2))
		}
	}

	func smartDevices() throws -> [SmartDevice] {
		try connection.query(
			"SELECT id, name, original_name, device_id, created_at, solve_count FROM smart_devices ORDER BY created_at"
		) {
			SmartDevice(
				id: $0.text(0),
				name: $0.text(1),
				originalName: $0.text(2),
				deviceID: $0.text(3),
				createdAt: $0.date(4) ?? .now,
				solveCount: $0.int(5)
			)
		}
	}

	func details(ofSolve id: String) throws -> SolveDetails? {
		try connection.query(
			"""
			SELECT notes, inspection_time, smart_device_id, smart_turn_count, smart_turns,
				(SELECT name FROM smart_devices WHERE id = solves.smart_device_id)
			FROM solves WHERE id = ?
			""",
			.text(id)
		) {
			var details = SolveDetails()
			details.notes = $0.optionalText(0)
			details.inspectionTime = $0.optionalDouble(1)
			details.smartDeviceID = $0.optionalText(2)
			details.smartTurnCount = $0.optionalInt(3)
			details.smartTurns = $0.optionalText(4)
			details.smartDeviceName = $0.optionalText(5)
			return details
		}.first
	}

	func jsonList(_ values: some Collection<String>) throws -> String {
		String(decoding: try JSONEncoder().encode(Array(values)), as: UTF8.self)
	}
}

private struct SolveRowReader {
	private var sharedText: [String: String] = [:]

	mutating func read(_ row: SQLiteRow) -> Solve {
		var solve = Solve(
			id: row.text(0),
			rawTime: row.double(2),
			eventType: row.text(3),
			scramble: row.text(4),
			sessionID: shared(row.optionalText(5)),
			startedAt: row.date(6),
			endedAt: row.date(7),
			createdAt: row.date(8),
			dnf: row.bool(9),
			plusTwo: row.bool(10),
			fromTimer: row.bool(11),
			bulk: row.bool(12),
			isSmartCube: row.bool(13),
			trainerName: row.optionalText(14),
			trainingSessionID: row.optionalText(15),
			notes: row.optionalText(16),
			inspectionTime: row.optionalDouble(17),
			smartDeviceID: shared(row.optionalText(18)),
			smartTurnCount: row.optionalInt(19)
		)
		let time = row.double(1)
		if time != solve.time { solve.time = time }
		return solve
	}

	mutating func readPayload(_ row: SQLiteRow) -> SolvePayload {
		var solve = read(row)
		solve.smartTurns = row.optionalText(20)
		return SolvePayload(solve)
	}

	private mutating func shared(_ text: String?) -> String? {
		guard let text else { return nil }
		if let existing = sharedText[text] { return existing }
		sharedText[text] = text
		return text
	}
}
