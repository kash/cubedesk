import Foundation
import Observation

@MainActor
@Observable
public final class TrainerStore {
	public var isLoading: Bool { loading != nil }
	public private(set) var isSaving = false
	public private(set) var errorMessage: String?
	private var loading: Task<Void, Never>?
	private var catalog = TrainerIndex()
	@ObservationIgnored private var source: TrainerSource?
	@ObservationIgnored private var hasReadCache = false
	@ObservationIgnored private var lastRefresh: Date?
	@ObservationIgnored private var revision = 0

	public var cases: [TrainerCase] { catalog.cases }

	public func caseByID(_ id: String) -> TrainerCase? {
		catalog.caseByID(id)
	}

	func attach(client: APIClient, location: StorageLocation, accountDirectory: URL?) {
		let root: URL? = if case .directory(let url) = location { url } else { nil }
		source = TrainerSource(client: client, root: root, accountDirectory: accountDirectory)
		catalog = TrainerIndex()
		loading?.cancel()
		loading = nil
		isSaving = false
		errorMessage = nil
		hasReadCache = false
		lastRefresh = nil
	}

	public func load() async {
		if let lastRefresh, Date.now.timeIntervalSince(lastRefresh) < 60 { return }
		await refresh()
	}

	public func refresh() async {
		if let loading { return await loading.value }
		guard let source, !isSaving else { return }
		let task = Task { await reload(from: source) }
		loading = task
		await task.value
		if self.source === source { loading = nil }
	}

	private func reload(from source: TrainerSource) async {
		guard self.source === source else { return }
		errorMessage = nil
		if !hasReadCache {
			let cached = await source.cached()
			guard self.source === source else { return }
			catalog = cached
			hasReadCache = true
		}
		let revision = revision
		let (updated, message) = await source.fetch(previous: catalog.preferences)
		guard self.source === source, !Task.isCancelled, revision == self.revision else { return }
		catalog = updated
		errorMessage = message
		lastRefresh = message == nil ? .now : nil
		if source.client != nil { try? await source.save(updated.preferences) }
	}

	@discardableResult
	func change(_ action: (APIClient?, inout TrainerPreferences) async throws -> String) async throws -> String {
		guard let source, hasReadCache, !isSaving else {
			throw TrainerError("Please wait for the current change to finish.")
		}
		isSaving = true
		revision += 1
		defer { if self.source === source { isSaving = false } }
		var preferences = catalog.preferences
		let id = try await action(source.client, &preferences)
		guard self.source === source else { throw CancellationError() }
		if source.client == nil {
			try await source.save(preferences)
		} else {
			try? await source.save(preferences)
		}
		guard self.source === source else { throw CancellationError() }
		catalog.preferences = preferences
		catalog.update(id)
		return id
	}

	public func setFavorite(_ favorite: Bool, for id: String) async throws {
		guard let item = caseByID(id), item.isFavorite != favorite else { return }
		try await change { client, preferences in
			let path = favorite ? "trainer.createFavorite" : "trainer.deleteFavorite"
			try await client?.mutate(path, ["cubeKey": id])
			if favorite {
				preferences.favorites.insert(id)
			} else {
				preferences.favorites.remove(id)
			}
			return id
		}
	}

	public func setLearningState(_ state: TrainerLearningState, for id: String) async throws {
		guard let item = caseByID(id), item.learningState != state else { return }
		try await change { client, preferences in
			let value = switch state {
			case .notLearned where preferences.legacyProgress == true: "learning"
			case .noData where preferences.legacyProgress == true: "not_started"
			default: state.rawValue
			}
			try await client?.mutate("trainer.setLearningState", ["cubeKey": id, "state": value])
			preferences.progress[id] = state == .noData ? nil : state.rawValue
			return id
		}
	}
}

struct TrainerError: LocalizedError {
	let message: String

	init(_ message: String) {
		self.message = message
	}

	var errorDescription: String? { message }
}
