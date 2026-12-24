import Foundation

struct OutboxEntry: Sendable {
	let id: Int
	let operation: Operation
	let createdAt: Date
	let attempts: Int
}

struct OutboxCounts: Sendable, Equatable {
	var pending = 0
	var failed = 0
}

extension Database {
	private static let failureLimit = 3
	private static let smallestImport = 10

	func enqueue(_ operation: Operation) throws {
		switch operation {
		case .updateSolve(let id, let patch):
			if try mergeIntoUnsentEntry(id, patch) { return }
			try append(operation)
		case .deleteSolve(let id):
			if try discardUnsentCreates([id]).isEmpty { try append(operation) }
		case .deleteSolves(let ids):
			let discarded = Set(try discardUnsentCreates(ids))
			let remaining = ids.filter { !discarded.contains($0) }
			if !remaining.isEmpty { try append(.deleteSolves(ids: remaining)) }
		case .deleteSession(let id):
			for entry in try entries("WHERE error IS NOT NULL") {
				if case .createSolve(let solve) = entry.operation, solve.session_id == id { try remove(entry) }
			}
			try append(operation)
		case .updateSettings(let values):
			if let last = try entries("ORDER BY position DESC LIMIT 1").first, last.attempts == 0,
				case .updateSettings(let earlier) = last.operation
			{
				try rewrite(last.id, .updateSettings(earlier.merging(values) { $1 }))
			} else {
				try append(operation)
			}
		case .updateQuickStats, .reorderSessions, .uploadTimerBackground, .deleteTimerBackground:
			try connection.run("DELETE FROM outbox WHERE kind = ? AND attempts = 0", .text(operation.kind.rawValue))
			try append(operation)
		default:
			try append(operation)
		}
	}

	func append(_ operation: Operation, first: Bool = false) throws {
		let position =
			first
			? "COALESCE((SELECT MIN(position) FROM outbox), 0) - 1"
			: "COALESCE((SELECT MAX(position) FROM outbox), 0) + 1"
		try connection.run(
			"INSERT INTO outbox (position, kind, record_id, operation, created_at) VALUES (\(position), ?, ?, ?, ?)",
			.text(operation.kind.rawValue), SQLiteValue(operation.recordID), .text(try encoded(operation)),
			SQLiteValue(Date.now)
		)
	}

	func outbox() throws -> [OutboxEntry] {
		try entries("ORDER BY position")
	}

	func outboxCounts() throws -> OutboxCounts {
		try connection.query("SELECT COUNT(*), COUNT(error) FROM outbox") {
			OutboxCounts(pending: $0.int(0), failed: $0.int(1))
		}.first ?? OutboxCounts()
	}

	func takeNextEntries(batchingSolves: Bool) throws -> [OutboxEntry] {
		try connection.transaction {
			guard let first = try entries("WHERE error IS NULL ORDER BY position LIMIT 1").first else { return [] }
			var batch = [first]
			if batchingSolves, case .createSolve(let solve) = first.operation, solve.canBeImported {
				batch = Array(
					try entries("WHERE error IS NULL ORDER BY position LIMIT 200").prefix { entry in
						guard case .createSolve(let other) = entry.operation else { return false }
						return other.canBeImported && other.session_id == solve.session_id
							&& entry.attempts == first.attempts
					}
				)
				if batch.count < Self.smallestImport { batch = [first] }
			}
			try changeAttempts(batch, by: 1)
			return batch
		}
	}

	func returnUnsent(_ entries: [OutboxEntry]) throws {
		try connection.transaction { try changeAttempts(entries, by: -1) }
	}

	func complete(_ entries: [OutboxEntry], rejected: Bool = false) throws {
		try connection.transaction {
			for entry in entries { try remove(entry) }
			if rejected {
				try setMetadata(.needsFullDownload, "1")
			} else if entries.contains(where: \.operation.changesLibrary) {
				try setMetadata(.needsHashUpdate, "1")
			}
		}
	}

	func completeImport(_ entries: [OutboxEntry], into sessionID: String) throws {
		try connection.transaction {
			try complete(entries)
			if let current = try settingValues()["session_id"], current != .text(sessionID), current != .null {
				try enqueue(.updateSettings(["session_id": current]))
			}
		}
	}

	func hasUnsentTimerBackground() throws -> Bool {
		try !entries("WHERE kind = ?", .text(Operation.Kind.timerBackground.rawValue)).isEmpty
	}

	func setAside(_ entry: OutboxEntry, error: String) throws {
		try connection.run("UPDATE outbox SET error = ? WHERE id = ?", .text(error), SQLiteValue(entry.id))
	}

	func recordFailure(_ entry: OutboxEntry, error: String) throws {
		try connection.run(
			"UPDATE outbox SET failures = failures + 1, error = CASE WHEN failures + 1 >= ? THEN ? END WHERE id = ?",
			SQLiteValue(Self.failureLimit), .text(error), SQLiteValue(entry.id)
		)
	}

	func retryFailedEntries() throws {
		try connection.run("UPDATE outbox SET error = NULL, failures = 0 WHERE error IS NOT NULL")
	}

	func recoverCreate(_ entry: OutboxEntry) throws -> ServerDataResult? {
		try connection.transaction {
			guard case .createSolve(let sent) = entry.operation else { return nil }
			guard let current = try payload(ofSolve: sent.id), let sessionID = current.session_id else {
				try remove(entry)
				return nil
			}

			let creation = try connection.query(
				"SELECT error FROM outbox WHERE record_id = ? AND kind = 'other'", .text(sessionID)
			) { $0.optionalText(0) }.first
			if case .some(.some(let error)) = creation {
				try setAside(entry, error: error)
				return nil
			}
			if creation != nil || sessionID != sent.session_id {
				try connection.run("DELETE FROM outbox WHERE record_id = ?", .text(sent.id))
				try append(.createSolve(current))
				return nil
			}
			return try recreateSession(sessionID)
		}
	}

	func removeSmartDevice(from entry: OutboxEntry) throws {
		guard case .createSolve(var solve) = entry.operation else { return }
		solve.smart_device_id = nil
		try rewrite(entry.id, .createSolve(solve))
	}

	func remapOutbox(_ aliases: [String: String]) throws {
		for entry in try outbox() {
			let operation = entry.operation.remapped(aliases)
			if operation != entry.operation { try rewrite(entry.id, operation) }
		}
	}

	private func mergeIntoUnsentEntry(_ id: String, _ patch: SolvePatch) throws -> Bool {
		let latest = try entries(
			"""
			WHERE record_id = ? AND position > COALESCE((SELECT MAX(position) FROM outbox WHERE kind = 'other'), -1e15)
			ORDER BY position DESC LIMIT 1
			""",
			.text(id)
		).first
		guard let latest, latest.attempts == 0 else { return false }

		switch latest.operation {
		case .createSolve(var solve):
			solve.apply(patch)
			try rewrite(latest.id, .createSolve(solve))
			return true
		case .updateSolve(_, var earlier):
			earlier.merge(patch)
			try rewrite(latest.id, .updateSolve(id: id, patch: earlier))
			return true
		default:
			return false
		}
	}

	private func remove(_ entry: OutboxEntry) throws {
		try connection.run("DELETE FROM outbox WHERE id = ?", SQLiteValue(entry.id))
	}

	private func discardUnsentCreates(_ ids: [String]) throws -> [String] {
		try connection.run(
			"DELETE FROM outbox WHERE error IS NOT NULL AND record_id IN (SELECT value FROM json_each(?))",
			.text(try jsonList(ids))
		)
		let unsent = try connection.query(
			"""
			SELECT record_id, position FROM outbox
			WHERE kind = 'createSolve' AND attempts = 0 AND record_id IN (SELECT value FROM json_each(?))
			""",
			.text(try jsonList(ids))
		) { ($0.text(0), $0.double(1)) }
		for (id, position) in unsent {
			try connection.run("DELETE FROM outbox WHERE record_id = ? AND position >= ?", .text(id), .real(position))
		}
		return unsent.map(\.0)
	}

	private func changeAttempts(_ entries: [OutboxEntry], by change: Int) throws {
		for entry in entries {
			try connection.run(
				"UPDATE outbox SET attempts = attempts + ? WHERE id = ?", SQLiteValue(change), SQLiteValue(entry.id)
			)
		}
	}

	private func entries(_ clause: String, _ values: SQLiteValue...) throws -> [OutboxEntry] {
		let decoder = JSONDecoder()
		return try connection.query("SELECT id, operation, created_at, attempts FROM outbox \(clause)", values) {
			OutboxEntry(
				id: $0.int(0),
				operation: try decoder.decode(Operation.self, from: Data($0.text(1).utf8)),
				createdAt: $0.date(2) ?? .now,
				attempts: $0.int(3)
			)
		}
	}

	private func rewrite(_ id: Int, _ operation: Operation) throws {
		try connection.run("UPDATE outbox SET operation = ? WHERE id = ?", .text(try encoded(operation)), SQLiteValue(id))
	}

	private func encoded(_ operation: Operation) throws -> String {
		String(decoding: try JSONEncoder().encode(operation), as: UTF8.self)
	}
}

extension SolvePayload {
	var canBeImported: Bool {
		session_id != nil && smart_device_id == nil && raw_time >= 0 && started_at >= 0 && !event_type.isEmpty
	}
}
