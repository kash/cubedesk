import CubeDeskCore
import Foundation
import Observation

@MainActor
@Observable
final class LocalStore {
	private struct UnwrittenOperation {
		let operation: Operation
		let isApplied: Bool
	}

	@ObservationIgnored let database: Database
	@ObservationIgnored private(set) var aliases: [String: String]
	@ObservationIgnored var onOperation: ((Operation) -> Void)?
	private(set) var outboxCounts = OutboxCounts()
	private(set) var writeError: (any Error)?

	@ObservationIgnored private(set) var lateOperations: [Operation] = []

	@ObservationIgnored private var isStopped = false
	@ObservationIgnored private var unwritten: [UnwrittenOperation] = []
	@ObservationIgnored private var lastJob: Task<Void, Never>?

	init(_ database: Database) async {
		self.database = database
		aliases = await database.aliases
		await refreshCounts()
	}

	var unwrittenOperations: [Operation] {
		unwritten.filter(\.isApplied).map { $0.operation.remapped(aliases) }
	}

	func submit(_ operation: Operation, isApplied: Bool = true) {
		if isStopped { return lateOperations.append(operation) }
		unwritten.append(UnwrittenOperation(operation: operation, isApplied: isApplied))
		enqueue { [self] in
			await write(operation)
			unwritten.removeFirst()
			await refreshCounts()
			onOperation?(operation)
		}
	}

	func run<Output: Sendable>(
		_ work: @escaping @Sendable (Database) async throws -> Output,
		then finish: @escaping @MainActor (Output) -> Void = { _ in }
	) async throws -> Output {
		try await withCheckedThrowingContinuation { continuation in
			enqueue { [self] in
				do {
					let output = try await work(database)
					finish(output)
					await refreshCounts()
					continuation.resume(returning: output)
				} catch {
					continuation.resume(throwing: error)
				}
			}
		}
	}

	func learn(_ aliases: [String: String]) {
		self.aliases = aliases
	}

	func flush() async {
		await lastJob?.value
	}

	func stopWriting() async {
		isStopped = true
		await flush()
	}

	func resumeWriting() {
		isStopped = false
		let operations = lateOperations
		lateOperations = []
		operations.forEach { submit($0) }
	}

	func close() async {
		await flush()
		await database.close()
	}

	private func enqueue(_ job: @escaping @MainActor () async -> Void) {
		let previous = lastJob
		lastJob = Task {
			await previous?.value
			await job()
		}
	}

	private func write(_ operation: Operation) async {
		var attempts = 0
		while true {
			do {
				try await database.perform(operation)
				if writeError != nil { writeError = nil }
				return
			} catch {
				writeError = error
				attempts += 1
				let isTemporary = (error as? SQLiteError)?.isTemporary ?? false
				if !isTemporary && attempts == 3 { return }
				try? await Task.sleep(for: .seconds(min(5, 0.2 * Double(attempts))))
			}
		}
	}

	private func refreshCounts() async {
		let counts = (try? await database.outboxCounts()) ?? outboxCounts
		if counts != outboxCounts { outboxCounts = counts }
	}
}
