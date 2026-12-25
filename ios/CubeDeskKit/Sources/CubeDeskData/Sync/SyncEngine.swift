import CubeDeskCore
import Foundation
import Observation

@MainActor
@Observable
public final class SyncEngine {
	public enum Status: Equatable, Sendable {
		case localOnly
		case idle
		case syncing
		case downloading
		case offline
		case loginExpired
		case banned
		case failed(String)
	}

	struct Connection {
		let accountID: String
		let client: APIClient
		let store: LocalStore
	}

	struct Hooks {
		var publish: @MainActor (ServerDataResult) -> Void
		var receiveUser: @MainActor (RemoteUser) async -> Void
		var finishPull: @MainActor () -> Void
		var isTiming: @MainActor () -> Bool
		var readTimerBackground: @MainActor (String) async -> Data?
	}

	private static let pullInterval = Duration.seconds(10)
	private static let loginConfirmationDelay: TimeInterval = 3

	public internal(set) var status = Status.localOnly
	public private(set) var lastSyncedAt: Date?

	private var connection: Connection?
	@ObservationIgnored var hooks: Hooks?
	@ObservationIgnored var hasAdoptedSelection = false
	@ObservationIgnored var hasLoadedDevices = false
	@ObservationIgnored private var needsPush = false
	@ObservationIgnored private var needsPull = false
	@ObservationIgnored private var failures = 0
	@ObservationIgnored private var lastPull: ContinuousClock.Instant?
	@ObservationIgnored private var retriesFailedChanges = false
	@ObservationIgnored private var failedRetries = 0
	@ObservationIgnored private var nextFailedRetry: ContinuousClock.Instant?
	@ObservationIgnored private var suspectsExpiredLogin = false
	@ObservationIgnored private var runner: Task<Void, Never>?
	@ObservationIgnored private var scheduledStart: Task<Void, Never>?

	init() {}

	public var pendingChanges: Int { connection?.store.outboxCounts.pending ?? 0 }
	public var failedChanges: Int { connection?.store.outboxCounts.failed ?? 0 }

	public func sync() async {
		requestSync()
		await settle()
	}

	public func requestSync() {
		needsPush = true
		needsPull = true
		retriesFailedChanges = true
		start()
	}

	public func downloadEverythingAgain() async {
		guard let connection else { return }
		_ = try? await connection.store.run { try await $0.setMetadata(.needsFullDownload, "1") }
		await sync()
	}

	public func didBecomeActive() {
		if let lastPull, lastPull.duration(to: .now) < Self.pullInterval, status == .idle { return }
		requestSync()
	}

	public func finishPendingWork() async {
		guard let connection else { return }
		await connection.store.flush()
		if needsPush || pendingChanges > failedChanges { start() }
		await settle()
	}

	func attach(_ connection: Connection) async {
		await detach()
		self.connection = connection
		connection.store.onOperation = { [weak self] operation in self?.push(operation) }
		status = connection.client.token == nil ? .loginExpired : .idle
		if connection.client.token != nil { requestSync() }
	}

	func detach() async {
		connection?.store.onOperation = nil
		connection = nil
		scheduledStart?.cancel()
		scheduledStart = nil
		runner?.cancel()
		await runner?.value
		runner = nil
		needsPush = false
		needsPull = false
		hasAdoptedSelection = false
		hasLoadedDevices = false
		failures = 0
		lastPull = nil
		retriesFailedChanges = false
		failedRetries = 0
		nextFailedRetry = nil
		suspectsExpiredLogin = false
		lastSyncedAt = nil
		status = .localOnly
	}

	private func push(_ operation: Operation) {
		needsPush = true
		switch operation {
		case .updateSettings, .updateQuickStats, .resetSettings: start(after: 1)
		default: start()
		}
	}

	private func settle() async {
		while let runner { await runner.value }
	}

	private func start(after delay: TimeInterval) {
		if scheduledStart != nil { return }
		scheduledStart = Task { [weak self] in
			try? await Task.sleep(for: .seconds(delay))
			if Task.isCancelled { return }
			self?.start()
		}
	}

	private func start() {
		scheduledStart?.cancel()
		scheduledStart = nil
		guard runner == nil, let connection, connection.client.token != nil else { return }
		runner = Task { [weak self] in
			await self?.work(connection)
		}
	}

	private func work(_ connection: Connection) async {
		defer { runner = nil }
		while !Task.isCancelled, needsPush || needsPull {
			let isPulling = needsPull
			needsPush = false
			needsPull = false
			do {
				if status != .downloading, status != .loginExpired { status = .syncing }
				try await retryFailedChangesIfDue(connection)
				try await push(connection)
				if isPulling {
					try await pull(connection)
					lastSyncedAt = .now
					lastPull = .now
				}
				failures = 0
				suspectsExpiredLogin = false
				status = .idle
			} catch {
				needsPush = true
				needsPull = needsPull || isPulling
				handle(error)
				return
			}
		}
		if !Task.isCancelled { scheduleFailedRetry() }
	}

	func apply(
		_ connection: Connection,
		_ change: @escaping @Sendable (Database) async throws -> ServerDataResult?
	) async throws -> ServerDataResult? {
		try await waitForTimer()
		return try await connection.store.run(change) { [hooks] result in
			if let result { hooks?.publish(result) }
		}
	}

	func waitForTimer() async throws {
		while hooks?.isTiming() == true { try await Task.sleep(for: .milliseconds(100)) }
	}

	private func retryFailedChangesIfDue(_ connection: Connection) async throws {
		let isDue = nextFailedRetry.map { $0 <= .now } ?? false
		guard retriesFailedChanges || isDue else { return }
		_ = try await connection.store.run { try await $0.retryFailedEntries() }
		retriesFailedChanges = false
		nextFailedRetry = nil
	}

	private func scheduleFailedRetry() {
		if failedChanges == 0 {
			failedRetries = 0
			nextFailedRetry = nil
			return
		}
		if nextFailedRetry == nil {
			failedRetries += 1
			nextFailedRetry = .now + .seconds(Self.backoff(failedRetries + 2))
		}
		if let nextFailedRetry {
			needsPush = true
			start(after: max(0, ContinuousClock.now.duration(to: nextFailedRetry) / .seconds(1)))
		}
	}

	private static func backoff(_ attempt: Int) -> TimeInterval {
		min(300, pow(2, Double(attempt))) * .random(in: 0.8...1.2)
	}

	private func handle(_ error: any Error) {
		if error is CancellationError { return }
		switch error as? APIError {
		case .unauthorized:
			if !suspectsExpiredLogin {
				suspectsExpiredLogin = true
				start(after: Self.loginConfirmationDelay)
				return
			}
			status = .loginExpired
		case .banned:
			status = .banned
			return
		case .offline, .interrupted, .unavailable:
			status = .offline
		default:
			status = .failed(error.localizedDescription)
		}
		failures += 1
		start(after: Self.backoff(failures))
	}
}
