import CubeDeskCore
import Foundation
import Observation
import Synchronization

@MainActor
@Observable
public final class Library {
	public struct EventCount: Hashable, Sendable {
		public let eventType: String
		public let count: Int
	}

	static let largeChange = 10_000
	private static let previewCount = 1000

	public private(set) var sessions: [Session] = []
	public private(set) var isLoaded = false
	public private(set) var revision = 0
	private var hiddenSolves: [String: Solve] = [:]

	@ObservationIgnored var client: APIClient?
	@ObservationIgnored private(set) var store: LocalStore?
	@ObservationIgnored let settings: SettingsStore
	@ObservationIgnored private var index = SolveIndex()
	@ObservationIgnored private var reloads = 0
	@ObservationIgnored private lazy var statisticsStore = StatisticsStore { [unowned self] in index.solves($0) }
	@ObservationIgnored private var sessionEventTypes: [String: (revision: Int, eventTypes: [String])] = [:]

	init(settings: SettingsStore) {
		self.settings = settings
	}

	public var isStorageFailing: Bool {
		store?.writeError != nil
	}

	public func solves(_ filter: SolveFilter = SolveFilter()) -> [Solve] {
		_ = revision
		return index.solves(resolved(filter))
	}

	public func count(_ filter: SolveFilter = SolveFilter()) -> Int {
		solves(filter).count
	}

	public func revision(_ filter: SolveFilter) -> Int {
		_ = revision
		return index.revision(resolved(filter))
	}

	public func statistics(_ filter: SolveFilter, averages: Set<Int> = []) -> LiveStatistics {
		_ = revision
		return statisticsStore.live(resolved(filter), averages: averages)
	}

	public func solve(id: String) -> Solve? {
		_ = revision
		return index.solve(id: id)
	}

	public var eventsSolved: [EventCount] {
		_ = revision
		return index.countsByEvent
			.filter { $0.value > 0 }
			.map { EventCount(eventType: $0.key, count: $0.value) }
			.sorted { ($0.count, $1.eventType) > ($1.count, $0.eventType) }
	}

	public func session(id: String) -> Session? {
		let id = resolved(id)
		return sessions.first { $0.id == id }
	}

	public var currentSession: Session? {
		settings.sessionID.flatMap { session(id: $0) }
	}

	public func eventTypes(inSession id: String) async -> [String] {
		let filter = SolveFilter(sessionID: resolved(id), fromTimerOnly: false)
		let current = revision(filter)
		if let known = sessionEventTypes[id], known.revision == current { return known.eventTypes }

		let solves = solves(filter)
		let eventTypes = await Task.detached(priority: .userInitiated) {
			var seen: Set<String> = []
			return solves.compactMap { seen.insert($0.eventType).inserted ? $0.eventType : nil }
		}.value
		if current == revision(filter) { sessionEventTypes[id] = (current, eventTypes) }
		return eventTypes
	}

	public func lastEventType(inSession id: String) -> String? {
		solves(SolveFilter(sessionID: id, fromTimerOnly: false)).first?.eventType
	}

	public var hasRemoteDetails: Bool {
		client?.token != nil
	}

	public func shareURL(for id: String) async throws -> URL {
		guard let client, client.token != nil else { throw APIError.unauthorized }
		let code: String = try await client.mutate("solve.share", ["id": id])
		return client.baseURL.appending(path: "solve").appending(path: code)
	}

	public func storedDetails(for id: String) async -> SolveDetails {
		guard let store else { return SolveDetails() }
		await store.flush()
		return (try? await store.database.details(ofSolve: id)) ?? SolveDetails()
	}

	public func details(for id: String) async throws -> SolveDetails {
		guard let store else { return SolveDetails() }
		await store.flush()
		var details = try await store.database.details(ofSolve: id) ?? SolveDetails()
		guard let client, client.token != nil else { return details }

		do {
			let remote: RemoteSolveDetails = try await client.query("solve.get", ["id": id])
			_ = try await store.run { try await $0.save(remote) }
			details = try await store.database.details(ofSolve: id) ?? details
			details.smartDeviceName = remote.smart_device?.name ?? details.smartDeviceName
			details.steps = remote.solve_method_steps.sorted { $0.index < $1.index }
			details.loadedFromServer = true
		} catch is APIError {
			return details
		}
		return details
	}

	func attach(_ store: LocalStore, sessions: [Session]) {
		self.store = store
		self.sessions = sessions
		hiddenSolves = [:]
		isLoaded = false
		replaceIndex(with: SolveIndex())

		let filter = SolveFilter(eventType: settings.eventType, sessionID: settings.sessionID)
		Task {
			if let sessionID = filter.sessionID, let eventType = filter.eventType {
				_ = try? await store.run { database in
					let solves = try await database.newestSolves(
						sessionID: sessionID, eventType: eventType, limit: Self.previewCount
					)
					return SolveIndex(solves, preparing: [filter])
				} then: { [self] index in
					adopt(index, from: store)
				}
			}
			reload()
		}
	}

	func integrate(_ result: ServerDataResult) {
		sessions = result.sessions
		switch result.solves {
		case .some(let changed, let removed):
			var changes = changed.map { SolveIndex.Change(old: index.solve(id: $0.id), new: $0) }
			changes += removed.compactMap { id in
				index.solve(id: id).map { SolveIndex.Change(old: $0, new: nil) }
			}
			for id in removed { hiddenSolves[id] = nil }
			apply(changes)
			reapplyUnwritten()
		case .everything:
			reapplyUnwritten()
			reload()
		}
	}

	private func apply(_ operation: Operation) {
		sessions = sessions.applying(operation)
		apply(index.changes(for: operation))
	}

	private func apply(_ changes: [SolveIndex.Change]) {
		if changes.isEmpty { return }
		index.apply(changes)
		revision = index.revision
		statisticsStore.apply(changes)
	}

	func perform(_ operation: Operation) {
		let isLarge = index.affectedCount(operation) > Self.largeChange
		perform(operation, inMemory: !isLarge)
		if isLarge { reload() }
	}

	func perform(_ operation: Operation, inMemory: Bool) {
		if inMemory {
			apply(operation)
		} else {
			sessions = sessions.applying(operation)
		}
		store?.submit(operation, isApplied: inMemory)
	}

	func reload() {
		guard let store else { return }
		let filters = [
			SolveFilter(),
			SolveFilter(eventType: settings.eventType),
			SolveFilter(eventType: settings.eventType, sessionID: settings.sessionID),
		]
		reloads += 1
		let reload = reloads
		Task {
			_ = try? await store.run { [self] database -> SolveIndex? in
				guard await isLatest(reload) else { return nil }
				return SolveIndex(try await database.allSolves(), preparing: filters)
			} then: { [self] index in
				guard let index, store === self.store else { return }
				adopt(index, from: store)
				isLoaded = true
			}
		}
	}

	private func isLatest(_ reload: Int) -> Bool {
		reload == reloads
	}

	func resolved(_ id: String) -> String {
		store?.aliases[id] ?? id
	}

	private func resolved(_ filter: SolveFilter) -> SolveFilter {
		var filter = filter
		filter.sessionID = filter.sessionID.map { resolved($0) }
		filter.eventType = filter.eventType.map { resolved($0) }
		return filter
	}

	private func adopt(_ index: SolveIndex, from store: LocalStore) {
		guard store === self.store else { return }
		replaceIndex(with: index)
		reapplyUnwritten()
	}

	private func replaceIndex(with new: SolveIndex) {
		let retired = RetiredIndex(index)
		index = new
		index.restart(at: revision + 1)
		revision = index.revision
		statisticsStore.invalidate()
		Task.detached(priority: .utility) { retired.release() }
	}

	private func reapplyUnwritten() {
		for operation in store?.unwrittenOperations ?? [] { apply(operation) }
		for id in hiddenSolves.keys { hideSolve(id) }
	}

	public var hasHiddenSolves: Bool { !hiddenSolves.isEmpty }

	public func hideSolve(_ id: String) {
		guard let solve = index.solve(id: id) else { return }
		hiddenSolves[id] = solve
		apply([SolveIndex.Change(old: solve, new: nil)])
	}

	public func showHiddenSolves() {
		let solves = hiddenSolves.values.filter { index.solve(id: $0.id) == nil }
		hiddenSolves = [:]
		apply(solves.map { SolveIndex.Change(old: nil, new: $0) })
	}

	public func deleteHiddenSolves() {
		let ids = Array(hiddenSolves.keys)
		hiddenSolves = [:]
		for id in ids { perform(.deleteSolve(id: id)) }
	}
}

private final class RetiredIndex: Sendable {
	private let index: Mutex<SolveIndex?>

	init(_ index: SolveIndex) {
		self.index = Mutex(index)
	}

	func release() {
		index.withLock { $0 = nil }
	}
}
