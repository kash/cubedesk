import CubeDeskCore
import CubeDeskData
import SwiftUI

struct StatsScreen: View {
	private struct SessionRevision: Equatable {
		let id: String
		let revision: Int
	}

	private struct Following: Equatable {
		let filter: SolveFilter
		let isShown: Bool
	}

	@Environment(AppModel.self) private var model
	@Environment(\.verticalSizeClass) private var height
	@Environment(\.dynamicTypeSize) private var typeSize
	let feed: StatsFeed
	@State private var sessionEvents: [String] = []
	@State private var scope = StatsScope()
	@State private var sheet: StatsSheet?
	@State private var scrubber = Scrubber()
	@State private var scroll = ScrollPosition(edge: .top)
	@State private var isManaging = false
	@State private var isCreating = false
	@State private var actions = StatsActions()

	private var isEmpty: Bool { model.library.isLoaded && model.library.count() == 0 }

	private var usesTwoColumns: Bool { height == .compact && !typeSize.isAccessibilitySize }

	var body: some View {
		@Bindable var model = model
		let filter = scope.filter(in: model)
		let session = filter.sessionID.map { id in
			SessionRevision(id: id, revision: model.library.revision(SolveFilter(sessionID: id, fromTimerOnly: false)))
		}
		NavigationStack {
			ScrollView {
				page(filter)
					.frame(maxWidth: .infinity, alignment: .topLeading)
					.padding(.horizontal, Spacing.margin)
					.padding(.top, Spacing.l)
					.padding(.bottom, Spacing.xxl)
			}
			.scrollPosition($scroll)
			.scrollIndicators(.hidden)
			.overlay { emptyState(filter) }
			.background { Backdrop() }
			.navigationBarTitleDisplayMode(.inline)
			.toolbar {
				ToolbarItem(placement: .topBarLeading) {
					LibraryFilters(
						eventID: filter.eventType, eventIDs: eventIDs(filter),
						session: filter.sessionID.flatMap { model.library.session(id: $0) },
						manage: { isManaging = true }, create: { isCreating = true }
					) { event in
						show(StatsScope(SolveFilter(eventType: event, sessionID: filter.sessionID)))
					} selectSession: { showSession($0?.id, for: filter) }
					.dims(while: scrubber)
				}
				ToolbarItem(placement: .topBarTrailing) {
					Button { model.showSolves(for: filter) } label: {
						HStack(spacing: Spacing.s) {
							Image(systemName: "list.bullet")
							Text("Solves")
						}
						.font(.subheadline.weight(.medium))
					}
					.accessibilityLabel("Solves")
					.dims(while: scrubber)
				}
			}
			.navigationDestination(item: $model.solvesFilter) { filter in
				SolvesScreen(filter: filter)
			}
			.navigationDestination(isPresented: $isManaging) {
				SessionsScreen {
					showSession($0?.id, for: filter)
					isManaging = false
				}
			}
			.sheet(isPresented: $isCreating) {
				NewSessionSheet { showSession(model.library.currentSession?.id, for: filter) }
			}
		}
		.environment(\.usesTwoColumns, usesTwoColumns)
		.environment(\.statsActions, actions)
		.onChange(of: filter, initial: true) { _, filter in actions = makeActions(for: filter) }
		.sheet(item: $sheet) { sheet(for: $0) }
		.task(id: session) {
			guard let session else { return }
			let events = await model.library.eventTypes(inSession: session.id)
			if !Task.isCancelled { sessionEvents = events }
		}
		.task(id: Following(filter: filter, isShown: model.tab == .stats)) {
			if model.tab == .stats { await feed.follow(filter, of: model) }
		}
		.onChange(of: model.statsFilter, initial: true) { _, filter in
			guard let filter else { return }
			model.statsFilter = nil
			scope = StatsScope(filter)
			scroll.scrollTo(edge: .top)
		}
		.onChange(of: model.settings.eventType) { scope = StatsScope() }
	}

	private func eventIDs(_ filter: SolveFilter) -> [String] {
		if filter.sessionID != nil { return sessionEvents }
		return model.library.eventsSolved.map(\.eventType)
	}

	private func showSession(_ id: String?, for filter: SolveFilter) {
		Task {
			var event = filter.eventType
			if let id {
				let events = await model.library.eventTypes(inSession: id)
				guard filter == scope.filter(in: model) else { return }
				sessionEvents = events
				if let selected = event, !events.contains(selected) { event = events.first }
			}
			show(StatsScope(SolveFilter(eventType: event, sessionID: id)))
		}
	}

	@ViewBuilder private func page(_ filter: SolveFilter) -> some View {
		ZStack(alignment: .topLeading) {
			if isEmpty {
				EmptyView()
			} else if filter.eventType != nil, let report = feed.events[filter] {
				if report.solveCount > 0 {
					EventPage(report: report, scrubber: scrubber).id(filter).transition(.opacity)
				}
			} else if filter.eventType == nil, let report = feed.overviews[filter] {
				if report.habits.solveCount > 0 {
					OverviewPage(report: report, scrubber: scrubber) { event in
						show(StatsScope(SolveFilter(eventType: event.id, sessionID: filter.sessionID)))
					}
					.transition(.opacity)
				}
			} else {
				StatsLoading().id(filter)
			}
		}
	}

	@ViewBuilder private func emptyState(_ filter: SolveFilter) -> some View {
		if isEmpty {
			StatsEmpty(message: "Your stats start with your first solve.", action: "Go to the timer") { model.tab = .timer }
		} else if (feed.events[filter]?.solveCount ?? feed.overviews[filter]?.habits.solveCount) == 0 {
			if filter.sessionID != nil {
				StatsEmpty(message: "No solves here yet.", action: "Show all sessions") {
					show(StatsScope(SolveFilter(eventType: filter.eventType)))
				}
			} else {
				StatsEmpty(message: "No solves here yet.", action: "Show all events") { show(StatsScope(SolveFilter())) }
			}
		}
	}

	private func show(_ scope: StatsScope) {
		scrubber.clear()
		withAnimation(Motion.fade) { self.scope = scope }
		scroll.scrollTo(edge: .top)
	}

	@ViewBuilder private func sheet(for sheet: StatsSheet) -> some View {
		switch sheet {
		case .records(let records): RecordsSheet(records: records)
		case .solve(let id): SolveDetailSheet(solveID: id)
		case .average(let title, let time, let solves): AverageDetailSheet(title: title, time: time, solves: solves)
		}
	}

	private func makeActions(for filter: SolveFilter) -> StatsActions {
		StatsActions(
			openSolve: { sheet = .solve(id: $0) },
			openRecord: { moment, kind in
				sheet = model.library.statistics(filter).value.flatMap { StatsSheet(moment, kind, in: $0) }
			},
			showRecords: { sheet = .records($0) }
		)
	}
}
