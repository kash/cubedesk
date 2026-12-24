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

	private static let pullInterval: TimeInterval = 10

	public internal(set) var status = Status.localOnly
	public private(set) var lastSyncedAt: Date?

	private var connection: Connection?
	@ObservationIgnored var hooks: Hooks?
	@ObservationIgnored var hasAdoptedSelection = false
	@ObservationIgnored var hasLoadedDevices = false
	@ObservationIgnored private var needsPush = false
	@ObservationIgnored private var needsPull = false
	@ObservationIgnored private var failures = 0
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
		start()
	}

	public func downloadEverythingAgain() async {
		guard let connection else { return }
		_ = try? await connection.store.run { try await $0.setMetadata(.needsFullDownload, "1") }
		await sync()
	}

	public func didBecomeActive() {
		if let lastSyncedAt, -lastSyncedAt.timeIntervalSinceNow < Self.pullInterval, status == .idle { return }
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
		_ = try? await connection.store.run { try await $0.retryFailedEntries() }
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
				if status != .downloading { status = .syncing }
				try await push(connection)
				if isPulling {
					try await pull(connection)
					lastSyncedAt = .now
				}
				failures = 0
				status = .idle
			} catch {
				needsPush = true
				needsPull = needsPull || isPulling
				handle(error)
				return
			}
		}
	}

	private func handle(_ error: any Error) {
		if error is CancellationError { return }
		switch error as? APIError {
		case .unauthorized:
			status = .loginExpired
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
		let delay = min(300, pow(2, Double(failures)))
		start(after: delay * Double.random(in: 0.8...1.2))
	}
}
