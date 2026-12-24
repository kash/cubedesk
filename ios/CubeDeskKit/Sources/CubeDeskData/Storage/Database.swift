import CubeDeskCore
import Foundation

actor Database {
	let connection: SQLiteConnection
	let recordsChanges: Bool
	var aliases: [String: String]

	init(url: URL?, recordsChanges: Bool) throws {
		connection = try SQLiteConnection(path: url?.path(percentEncoded: false) ?? ":memory:")
		self.recordsChanges = recordsChanges
		try connection.execute("PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = OFF;")
		try DatabaseSchema.migrate(connection)
		aliases = Dictionary(
			uniqueKeysWithValues: try connection.query("SELECT old_id, new_id FROM aliases") {
				($0.text(0), $0.text(1))
			}
		)
	}

	func close() {
		connection.close()
	}

	func metadata(_ key: MetadataKey) throws -> String? {
		try connection.query("SELECT value FROM metadata WHERE key = ?", .text(key.rawValue)) { $0.text(0) }.first
	}

	func setMetadata(_ key: MetadataKey, _ value: String?) throws {
		if let value {
			try connection.run(
				"INSERT OR REPLACE INTO metadata (key, value) VALUES (?, ?)", .text(key.rawValue), .text(value)
			)
		} else {
			try connection.run("DELETE FROM metadata WHERE key = ?", .text(key.rawValue))
		}
	}
}

enum MetadataKey: String {
	case databaseID = "database_id"
	case mergedGuestID = "merged_guest_id"
	case account
	case revision
	case needsFullDownload = "needs_full_download"
	case needsHashUpdate = "needs_hash_update"
	case backgroundPath = "background_path"
	case backgroundFile = "background_file"
}

enum DatabaseSchema {
	private static let migrations = [
		"""
		CREATE TABLE solves (
			id TEXT PRIMARY KEY NOT NULL,
			time REAL NOT NULL,
			raw_time REAL NOT NULL,
			event_type TEXT NOT NULL,
			scramble TEXT NOT NULL,
			session_id TEXT,
			started_at INTEGER,
			ended_at INTEGER,
			created_at INTEGER,
			dnf INTEGER NOT NULL,
			plus_two INTEGER NOT NULL,
			from_timer INTEGER NOT NULL,
			bulk INTEGER NOT NULL,
			is_smart_cube INTEGER NOT NULL,
			trainer_name TEXT,
			training_session_id TEXT,
			notes TEXT,
			inspection_time REAL,
			smart_device_id TEXT,
			smart_turn_count INTEGER,
			smart_turns TEXT
		);
		CREATE INDEX solves_session_event ON solves (session_id, event_type, started_at);
		CREATE TABLE sessions (
			id TEXT PRIMARY KEY NOT NULL,
			name TEXT NOT NULL,
			position INTEGER NOT NULL,
			created_at INTEGER NOT NULL
		);
		CREATE TABLE settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
		CREATE TABLE event_types (
			id TEXT PRIMARY KEY NOT NULL,
			name TEXT NOT NULL,
			scramble TEXT NOT NULL
		);
		CREATE TABLE smart_devices (
			id TEXT PRIMARY KEY NOT NULL,
			name TEXT NOT NULL,
			original_name TEXT NOT NULL,
			device_id TEXT NOT NULL,
			created_at INTEGER NOT NULL,
			solve_count INTEGER NOT NULL
		);
		CREATE TABLE metadata (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
		CREATE TABLE aliases (old_id TEXT PRIMARY KEY NOT NULL, new_id TEXT NOT NULL);
		CREATE TABLE outbox (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			position REAL NOT NULL,
			kind TEXT NOT NULL,
			record_id TEXT,
			operation TEXT NOT NULL,
			created_at INTEGER NOT NULL,
			attempts INTEGER NOT NULL DEFAULT 0,
			failures INTEGER NOT NULL DEFAULT 0,
			error TEXT
		);
		CREATE INDEX outbox_position ON outbox (position);
		CREATE INDEX outbox_record ON outbox (record_id);
		INSERT INTO metadata (key, value) VALUES ('database_id', lower(hex(randomblob(16))));
		"""
	]

	static func migrate(_ connection: SQLiteConnection) throws {
		let version = try connection.query("PRAGMA user_version") { $0.int(0) }.first ?? 0
		for (index, migration) in migrations.enumerated().dropFirst(version) {
			try connection.transaction {
				try connection.execute(migration)
				try connection.execute("PRAGMA user_version = \(index + 1)")
			}
		}
	}
}
