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
			if try discardChanges(ofSolves: [id]).isEmpty { try append(operation) }
		case .deleteSolves(let ids):
			let unsent = try discardChanges(ofSolves: ids)
			let remaining = ids.filter { !unsent.contains($0) }
			if !remaining.isEmpty { try append(.deleteSolves(ids: remaining)) }
		case .deleteSession(let id):
			let failedSolves = try entries("WHERE error IS NOT NULL AND kind = 'createSolve'").compactMap { entry in
				if case .createSolve(let solve) = entry.operation, solve.session_id == id { solve.id } else { nil }
			}
			_ = try discardChanges(ofSolves: failedSolves)
			try append(operation)
		case .updateSettings(let values):
			if let last = try entries("ORDER BY position DESC LIMIT 1").first, last.attempts == 0,
				case .updateSettings(let earlier) = last.operation
			{
				try rewrite(last.id, .updateSettings(earlier.merging(values) { $1 }))
			} else {
				try append(operation)
			}
		case .updateQuickStats, .reorderSessions:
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
		try connection.query(
			"SELECT (SELECT COUNT(*) FROM outbox), (SELECT COUNT(*) FROM outbox WHERE error IS NOT NULL)"
		) {
			OutboxCounts(pending: $0.int(0), failed: $0.int(1))
		}.first ?? OutboxCounts()
	}

	func takeNextEntries(batchingSolves: Bool) throws -> [OutboxEntry] {
		try connection.transaction {
			guard let first = try sendableEntries(1).first else { return [] }
			var batch = [first]
			if batchingSolves, case .createSolve(let solve) = first.operation, solve.canBeImported {
				let creations = try sendableEntries(200).prefix { $0.operation.kind == .createSolve }
				batch = creations.filter { entry in
					guard case .createSolve(let other) = entry.operation else { return false }
					return other.canBeImported && other.session_id == solve.session_id
						&& entry.attempts == first.attempts
				}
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

	func knownSessionIDs() throws -> Set<String> {
		let removed = try outbox().compactMap { entry in
			switch entry.operation {
			case .deleteSession(let id), .mergeSession(let id, _): id
			default: nil
			}
		}
		return Set(try sessions().map(\.id)).union(removed)
	}

	func setAside(_ entry: OutboxEntry, error: String) throws {
		try connection.run("UPDATE outbox SET error = ? WHERE id = ?", .text(error), SQLiteValue(entry.id))
	}

	func recordFailure(_ entry: OutboxEntry, error: String) throws -> Bool {
		try connection.run(
			"UPDATE outbox SET failures = failures + 1, error = CASE WHEN failures + 1 >= ? THEN ? END WHERE id = ?",
			SQLiteValue(Self.failureLimit), .text(error), SQLiteValue(entry.id)
		)
		let isSetAside = try connection.query("SELECT error IS NOT NULL FROM outbox WHERE id = ?", SQLiteValue(entry.id)) {
			$0.bool(0)
		}
		return isSetAside.first ?? true
	}

	func retryFailedEntries() throws {
		try connection.run("UPDATE outbox SET error = NULL WHERE error IS NOT NULL")
	}

	func recoverCreate(_ entry: OutboxEntry) throws -> ServerDataResult? {
		try connection.transaction {
			guard case .createSolve(let sent) = entry.operation else { return nil }
			guard let current = try payload(ofSolve: sent.id), let sessionID = current.session_id else {
				try remove(entry)
				return nil
			}

			let isSessionUnsent = try !entries("WHERE record_id = ? AND kind = 'other'", .text(sessionID)).isEmpty
			if isSessionUnsent || sessionID != sent.session_id {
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

	private func discardChanges(ofSolves ids: [String]) throws -> Set<String> {
		let list = SQLiteValue.text(try jsonList(ids))
		let unsent = try connection.query(
			"""
			SELECT record_id FROM outbox
			WHERE kind = 'createSolve' AND attempts = 0 AND record_id IN (SELECT value FROM json_each(?))
			""",
			list
		) { $0.text(0) }
		try connection.run("DELETE FROM outbox WHERE record_id IN (SELECT value FROM json_each(?))", list)
		return Set(unsent)
	}

	private func sendableEntries(_ limit: Int) throws -> [OutboxEntry] {
		let hasFailures = try connection.query("SELECT EXISTS (SELECT 1 FROM outbox WHERE error IS NOT NULL)") {
			$0.bool(0)
		}
		if hasFailures.first != true { return try entries("ORDER BY position LIMIT \(limit)") }

		let failed = Set(try connection.query("SELECT id FROM outbox WHERE error IS NOT NULL") { $0.int(0) })
		var held = HeldOperations()
		var sendable: [OutboxEntry] = []
		for entry in try outbox() {
			if failed.contains(entry.id) || held.blocks(entry.operation) {
				held.add(entry.operation)
			} else {
				sendable.append(entry)
				if sendable.count == limit { break }
			}
		}
		return sendable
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
