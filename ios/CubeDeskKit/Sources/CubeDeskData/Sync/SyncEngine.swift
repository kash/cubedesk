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
		var endLogin: @MainActor () -> Void
	}

	enum Pull {
		case refresh, revisionChanged
	}

	private static let activationInterval = Duration.seconds(10)
	private static let pollInterval = Duration.seconds(30)
	private static let loginConfirmationDelay: TimeInterval = 3

	public internal(set) var status = Status.localOnly
	public private(set) var lastSyncedAt: Date?

	private var connection: Connection?
	@ObservationIgnored var hooks: Hooks?
	@ObservationIgnored var hasAdoptedSelection = false
	@ObservationIgnored var hasLoadedDevices = false
	@ObservationIgnored private var needsPush = false
	@ObservationIgnored private var pendingPull: Pull?
	@ObservationIgnored private var isActive = false
	@ObservationIgnored private var poller: Task<Void, Never>?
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
		pendingPull = .refresh
		retriesFailedChanges = true
		start()
	}

	public func downloadEverythingAgain() async {
		guard let connection else { return }
		_ = try? await connection.store.run { try await $0.setMetadata(.needsFullDownload, "1") }
		await sync()
	}

	public func didBecomeActive() {
		isActive = true
		startPolling()
		if let lastPull, lastPull.duration(to: .now) < Self.activationInterval, status == .idle { return }
		requestSync()
	}

	func willResignActive() {
		isActive = false
		stopPolling()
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
		status = .idle
		requestSync()
		startPolling()
	}

	func detach() async {
		stopPolling()
		connection?.store.onOperation = nil
		connection = nil
		scheduledStart?.cancel()
		scheduledStart = nil
		runner?.cancel()
		await runner?.value
		runner = nil
		needsPush = false
		pendingPull = nil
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

	private func startPolling() {
		guard isActive, connection?.client.token != nil, poller == nil else { return }
		poller = Task { [weak self] in
			while !Task.isCancelled {
				try? await Task.sleep(for: Self.pollInterval)
				guard !Task.isCancelled, let self else { return }
				await self.checkRevision()
			}
		}
	}

	private func stopPolling() {
		poller?.cancel()
		poller = nil
	}

	private var canPoll: Bool {
		!Task.isCancelled && isActive && status == .idle && runner == nil && pendingPull == nil
			&& hooks?.isTiming() != true
	}

	private func checkRevision() async {
		guard canPoll, let connection else { return }
		let previousPull = lastPull
		do {
			let latest: Int = try await connection.client.query("sync.rev")
			guard canPoll, previousPull == lastPull else { return }
			let position = try await connection.store.database.syncPosition()
			guard position.needsFullDownload || position.revision != latest else { return }
			guard canPoll, previousPull == lastPull else { return }
			pendingPull = .revisionChanged
			start()
		} catch {
			guard canPoll, previousPull == lastPull else { return }
			pendingPull = .refresh
			handle(error)
		}
	}

	private func push(_ operation: Operation) {
		needsPush = true
		switch operation {
		case .updateSettings, .updateQuickStats: start(after: 1)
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
		while !Task.isCancelled, needsPush || pendingPull != nil {
			let requestedPull = pendingPull
			needsPush = false
			pendingPull = nil
			do {
				if status != .downloading { status = .syncing }
				try await retryFailedChangesIfDue(connection)
				try await push(connection)
				if let requestedPull {
					try await pull(connection, requestedPull)
					lastSyncedAt = .now
					lastPull = .now
				}
				failures = 0
				suspectsExpiredLogin = false
				status = .idle
			} catch {
				needsPush = true
				if requestedPull != nil { pendingPull = .refresh }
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
			hooks?.endLogin()
			return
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
