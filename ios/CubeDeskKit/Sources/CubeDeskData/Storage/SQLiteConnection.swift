import Foundation
import SQLite3

struct SQLiteError: Error, CustomStringConvertible {
	let code: Int32
	let description: String

	var isDamaged: Bool {
		code == SQLITE_CORRUPT || code == SQLITE_NOTADB
	}

	var isTemporary: Bool {
		[SQLITE_FULL, SQLITE_IOERR, SQLITE_BUSY, SQLITE_LOCKED, SQLITE_CANTOPEN].contains(code & 0xFF)
	}
}

enum SQLiteValue: Sendable {
	case null
	case integer(Int64)
	case real(Double)
	case text(String)

	init(_ value: String?) { self = value.map { .text($0) } ?? .null }
	init(_ value: Double?) { self = value.map { .real($0) } ?? .null }
	init(_ value: Int?) { self = value.map { .integer(Int64($0)) } ?? .null }
	init(_ value: Int64?) { self = value.map { .integer($0) } ?? .null }
	init(_ value: Bool?) { self = value.map { .integer($0 ? 1 : 0) } ?? .null }
	init(_ value: Date?) { self = value.map { .integer($0.milliseconds) } ?? .null }
}

struct SQLiteRow {
	fileprivate let statement: OpaquePointer

	func isNull(_ column: Int32) -> Bool {
		sqlite3_column_type(statement, column) == SQLITE_NULL
	}

	func text(_ column: Int32) -> String {
		guard let bytes = sqlite3_column_text(statement, column) else { return "" }
		let count = Int(sqlite3_column_bytes(statement, column))
		return String(decoding: UnsafeBufferPointer(start: bytes, count: count), as: UTF8.self)
	}

	func optionalText(_ column: Int32) -> String? {
		isNull(column) ? nil : text(column)
	}

	func double(_ column: Int32) -> Double {
		sqlite3_column_double(statement, column)
	}

	func optionalDouble(_ column: Int32) -> Double? {
		isNull(column) ? nil : double(column)
	}

	func int(_ column: Int32) -> Int {
		Int(sqlite3_column_int64(statement, column))
	}

	func optionalInt(_ column: Int32) -> Int? {
		isNull(column) ? nil : int(column)
	}

	func bool(_ column: Int32) -> Bool {
		sqlite3_column_int(statement, column) != 0
	}

	func date(_ column: Int32) -> Date? {
		isNull(column) ? nil : Date(milliseconds: sqlite3_column_int64(statement, column))
	}
}

final class SQLiteConnection {
	private var handle: OpaquePointer?
	private var statements: [String: OpaquePointer] = [:]
	private var transactionDepth = 0

	init(path: String) throws {
		let flags = SQLITE_OPEN_READWRITE | SQLITE_OPEN_CREATE | SQLITE_OPEN_NOMUTEX
		let status = sqlite3_open_v2(path, &handle, flags, nil)
		guard status == SQLITE_OK else { throw error(status) }
		sqlite3_busy_timeout(handle, 5000)
	}

	deinit {
		close()
	}

	func close() {
		statements.values.forEach { sqlite3_finalize($0) }
		statements = [:]
		sqlite3_close_v2(handle)
		handle = nil
	}

	func execute(_ script: String) throws {
		let status = sqlite3_exec(handle, script, nil, nil, nil)
		guard status == SQLITE_OK else { throw error(status) }
	}

	func run(_ sql: String, _ values: SQLiteValue...) throws {
		try run(sql, values)
	}

	func run(_ sql: String, _ values: [SQLiteValue]) throws {
		try query(sql, values) { _ in }
	}

	func query<Output>(_ sql: String, _ values: SQLiteValue..., read: (SQLiteRow) throws -> Output) throws -> [Output] {
		try query(sql, values, read: read)
	}

	@discardableResult
	func query<Output>(_ sql: String, _ values: [SQLiteValue], read: (SQLiteRow) throws -> Output) throws -> [Output] {
		let statement = try prepare(sql)
		defer {
			sqlite3_reset(statement)
			sqlite3_clear_bindings(statement)
		}
		for (index, value) in values.enumerated() {
			try bind(value, to: statement, at: Int32(index + 1))
		}

		var output: [Output] = []
		let row = SQLiteRow(statement: statement)
		while true {
			switch sqlite3_step(statement) {
			case SQLITE_ROW: output.append(try read(row))
			case SQLITE_DONE: return output
			case let status: throw error(status)
			}
		}
	}

	func transaction<Output>(_ body: () throws -> Output) throws -> Output {
		if transactionDepth > 0 { return try body() }
		try execute("BEGIN IMMEDIATE")
		transactionDepth += 1
		defer { transactionDepth -= 1 }
		do {
			let output = try body()
			try execute("COMMIT")
			return output
		} catch {
			try? execute("ROLLBACK")
			throw error
		}
	}

	private func prepare(_ sql: String) throws -> OpaquePointer {
		if let statement = statements[sql] { return statement }
		var statement: OpaquePointer?
		let status = sqlite3_prepare_v3(handle, sql, -1, UInt32(SQLITE_PREPARE_PERSISTENT), &statement, nil)
		guard status == SQLITE_OK, let statement else { throw error(status) }
		statements[sql] = statement
		return statement
	}

	private func bind(_ value: SQLiteValue, to statement: OpaquePointer, at index: Int32) throws {
		let status =
			switch value {
			case .null: sqlite3_bind_null(statement, index)
			case .integer(let value): sqlite3_bind_int64(statement, index, value)
			case .real(let value): sqlite3_bind_double(statement, index, value)
			case .text(let value):
				sqlite3_bind_text(
					statement, index, value, Int32(value.utf8.count),
					unsafeBitCast(-1, to: sqlite3_destructor_type.self)
				)
			}
		guard status == SQLITE_OK else { throw error(status) }
	}

	private func error(_ status: Int32) -> SQLiteError {
		let message = handle.map { String(cString: sqlite3_errmsg($0)) } ?? "The database is closed"
		return SQLiteError(code: status, description: message)
	}
}
