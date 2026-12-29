import CubeDeskCore
import CubeDeskData
import SwiftUI

@MainActor
@Observable
final class SolveListModel {
	enum Scope: Hashable {
		case current, everything
		case session(String)
	}

	enum Target: Hashable, Sendable {
		case solve(String)
		case selection
	}

	enum Sheet: Identifiable {
		case solve(id: String)
		case session(Target)
		case event(Target)
		case text(title: String, solves: [Solve])

		var id: String {
			switch self {
			case .solve(let id): id
			case .session: "session"
			case .event: "event"
			case .text: "text"
			}
		}
	}

	private struct RefreshKey: Hashable {
		let query: SolveQuery
		let revision: Int
		let hiddenRevision: Int
		let day: Date
	}

	struct Deletion {
		let ids: [String]
		fileprivate let hidden: Set<String>
	}

	private static let undoTime = Duration.seconds(5)

	var scope: Scope
	var query: SolveQuery {
		didSet { if query != oldValue { selection.clear() } }
	}

	var selection = SolveSelection()
	var isSelecting = false {
		didSet { selection.clear() }
	}

	var sheet: Sheet?
	var solveToDelete: String?
	var confirmsBulkDelete = false
	private(set) var contents: SolveListContents?
	private(set) var records = PersonalRecords()
	private(set) var deletion: Deletion?
	private(set) var isWorking = false

	private var hiddenRevision = 0
	@ObservationIgnored private var hiddenIDs: Set<String> = []
	@ObservationIgnored private var shown: RefreshKey?
	@ObservationIgnored private var recordsRevision: Int?
	@ObservationIgnored private var undoTimer: Task<Void, Never>?

	init(filter: SolveFilter) {
		scope = filter.sessionID.map(Scope.session) ?? .everything
		query = SolveQuery(eventType: filter.eventType, sessionID: filter.sessionID)
	}

	func session(in library: Library) -> Session? {
		switch scope {
		case .current: library.currentSession
		case .session(let id): library.session(id: id) ?? library.currentSession
		case .everything: nil
		}
	}

	var selectedCount: Int {
		selection.count(of: contents?.solves.count ?? 0)
	}

	func follow(_ library: Library, settings: SettingsStore) async {
		while !Task.isCancelled {
			let (changes, signal) = AsyncStream.makeStream(of: Void.self)
			let key = withObservationTracking {
				followScope(in: library)
				return refreshKey(for: library)
			} onChange: {
				signal.finish()
			}
			if key != shown, !update(to: key, from: library) {
				await refresh(from: library, settings: settings)
			}
			refreshRecords(from: library)
			for await _ in changes {}
		}
	}

	private func followScope(in library: Library) {
		let session = session(in: library)
		if let session, scope != .current, session.id == library.currentSession?.id { scope = .current }
		if query.sessionID != session?.id { query = SolveQuery(sessionID: session?.id) }
	}

	private var shownSolves: SolveFilter { SolveFilter(sessionID: query.sessionID) }

	private func refreshKey(for library: Library) -> RefreshKey {
		RefreshKey(
			query: query, revision: library.revision(shownSolves), hiddenRevision: hiddenRevision,
			day: Calendar.current.startOfDay(for: .now)
		)
	}

	private func update(to key: RefreshKey, from library: Library) -> Bool {
		guard let contents, let shown, hiddenIDs.isEmpty, key.query == shown.query, key.day == shown.day,
			key.hiddenRevision == shown.hiddenRevision,
			let updated = contents.updated(with: library.solves(shownSolves))
		else { return false }
		show(updated, for: key)
		return true
	}

	func refresh(from library: Library, settings: SettingsStore) async {
		if deletion == nil, let id = hiddenIDs.first, library.solve(id: id) == nil { hiddenIDs = [] }
		let key = refreshKey(for: library)
		var query = query
		query.eventType = query.eventType.map { settings.event(id: $0)?.id ?? $0 }

		let updated = await Self.contents(library.solves(shownSolves), query, hiddenIDs)
		if Task.isCancelled || key != refreshKey(for: library) { return }
		show(updated, for: key)
	}

	private func show(_ updated: SolveListContents, for key: RefreshKey) {
		let retired = contents
		contents = updated
		shown = key
		Task.detached(priority: .utility) {
			try? await Task.sleep(for: .seconds(1))
			_ = retired
		}
	}

	private func refreshRecords(from library: Library) {
		let revision = library.revision(SolveFilter())
		if revision == recordsRevision { return }
		recordsRevision = revision
		let solves = library.solves()
		Task {
			let found = await Self.records(solves)
			if revision == recordsRevision, found.solveIDs != records.solveIDs { records = found }
		}
	}

	func setPenalty(_ penalty: Solve.Penalty, for target: Target, in library: Library) {
		switch target {
		case .solve(let id): library.setPenalty(penalty, forSolve: id)
		case .selection: changeSelection { library.setPenalty(penalty, forSolves: $0) }
		}
	}

	func move(_ target: Target, to session: Session, in library: Library) {
		switch target {
		case .solve(let id): library.updateSolve(id) { $0.sessionID = session.id }
		case .selection: changeSelection { library.moveSolves($0, toSession: session.id) }
		}
	}

	func changeEvent(of target: Target, to event: EventType, in library: Library) {
		switch target {
		case .solve(let id): library.updateSolve(id) { $0.eventType = event.id }
		case .selection: changeSelection { library.changeEvent(ofSolves: $0, to: event.id) }
		}
	}

	func requestDelete(_ id: String, from model: AppModel) -> Bool {
		guard model.library.solve(id: id) != nil else { return false }
		if model.settings.confirmDeleteSolve {
			solveToDelete = id
			return false
		}
		delete(id, from: model)
		return true
	}

	func delete(_ id: String, from model: AppModel) {
		finishDeletion(in: model.library)
		model.undo.delete(id)
	}

	func deleteSelection(from model: AppModel) {
		model.undo.finish()
		changeSelection { [self] ids in
			delete(Deletion(ids: ids, hidden: await Self.set(ids)), in: model.library)
		}
	}

	private func delete(_ deleted: Deletion, in library: Library) {
		finishDeletion(in: library)
		hiddenIDs = hiddenIDs.isEmpty ? deleted.hidden : hiddenIDs.union(deleted.hidden)
		hiddenRevision += 1
		withAnimation(Motion.snappy) { deletion = deleted }
		undoTimer = Task {
			try? await Task.sleep(for: Self.undoTime)
			if !Task.isCancelled { finishDeletion(in: library) }
		}
	}

	func undoDelete() {
		guard let deletion else { return }
		undoTimer?.cancel()
		if hiddenIDs.count == deletion.hidden.count { hiddenIDs = [] } else { hiddenIDs.subtract(deletion.hidden) }
		hiddenRevision += 1
		withAnimation(Motion.snappy) { self.deletion = nil }
	}

	func finishDeletion(in library: Library) {
		guard let deletion else { return }
		undoTimer?.cancel()
		withAnimation(Motion.snappy) { self.deletion = nil }
		library.deleteSolves(deletion.ids)
	}

	private func changeSelection(_ change: @escaping @MainActor ([String]) async -> Void) {
		guard let contents, !isWorking else { return }
		let selection = selection
		isWorking = true
		Task {
			let ids = await Self.ids(selection, contents)
			await change(ids)
			isWorking = false
			withAnimation(Motion.snappy) { isSelecting = false }
		}
	}

	private nonisolated static func contents(
		_ solves: [Solve], _ query: SolveQuery, _ hiddenIDs: Set<String>
	) async -> SolveListContents {
		await Task.detached(priority: .userInitiated) {
			SolveListContents(solvesNewestFirst: solves, query: query, hiding: hiddenIDs)
		}.value
	}

	private nonisolated static func records(_ solves: [Solve]) async -> PersonalRecords {
		await Task.detached(priority: .utility) { PersonalRecords(solvesNewestFirst: solves) }.value
	}

	private nonisolated static func ids(_ selection: SolveSelection, _ contents: SolveListContents) async -> [String] {
		await Task.detached(priority: .userInitiated) { selection.ids(in: contents.solves) }.value
	}

	private nonisolated static func set(_ ids: [String]) async -> Set<String> {
		await Task.detached(priority: .userInitiated) { Set(ids) }.value
	}
}
