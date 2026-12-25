import CubeDeskCore
import CubeDeskData
import SwiftUI

struct StatsScreen: View {
	private struct Following: Equatable {
		let filter: SolveFilter
		let isShown: Bool
	}

	@Environment(AppModel.self) private var model
	@Environment(\.verticalSizeClass) private var height
	@Environment(\.dynamicTypeSize) private var typeSize
	@State private var feed = StatsFeed()
	@State private var scope = StatsScope()
	@State private var sheet: StatsSheet?
	@State private var scrubber = Scrubber()
	@State private var scroll = ScrollPosition(edge: .top)
	@State private var safeArea = EdgeInsets()

	private var isEmpty: Bool { model.library.isLoaded && model.library.count() == 0 }

	private var usesTwoColumns: Bool { height == .compact && !typeSize.isAccessibilitySize }

	var body: some View {
		let filter = scope.filter(in: model)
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
			.screenHeader { header(filter).dims(while: scrubber) }
		}
		.onGeometryChange(for: EdgeInsets.self) { $0.safeAreaInsets } action: { safeArea = $0 }
		.environment(\.usesTwoColumns, usesTwoColumns)
		.environment(\.chartBleed, EdgeInsets(
			top: 0, leading: Spacing.margin + safeArea.leading, bottom: 0, trailing: Spacing.margin
		))
		.environment(\.statsActions, actions(for: filter))
		.sheet(item: $sheet) { sheet(for: $0, filter: filter) }
		.task(id: Following(filter: filter, isShown: model.tab == .stats)) {
			if model.tab == .stats { await feed.follow(filter, of: model) }
		}
		.task(id: model.library.isLoaded) {
			try? await Task.sleep(for: .milliseconds(500))
			if Task.isCancelled { return }
			await feed.prepare(model.library.eventsSolved.map(\.eventType), of: model)
		}
		.onChange(of: model.statsFilter, initial: true) { _, filter in
			guard let filter else { return }
			model.statsFilter = nil
			scope = StatsScope(filter)
			scroll.scrollTo(edge: .top)
		}
		.onChange(of: model.settings.eventType) { scope = StatsScope() }
		.onChange(of: model.library.isLoaded) { _, isLoaded in if !isLoaded { feed.reset() } }
	}

	@ViewBuilder private func header(_ filter: SolveFilter) -> some View {
		if isEmpty {
			ScreenHeader("Stats")
		} else {
			StatsHeader(
				event: filter.eventType.flatMap { model.settings.event(id: $0)?.name } ?? "All events",
				session: filter.sessionID.flatMap { model.library.session(id: $0)?.displayName } ?? "All sessions",
				onEvent: { sheet = .events }, onSession: { sheet = .sessions }
			)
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

	@ViewBuilder private func sheet(for sheet: StatsSheet, filter: SolveFilter) -> some View {
		switch sheet {
		case .events:
			StatsPicker(
				title: "Events",
				options: [.init(id: nil, name: "All events")] + model.settings.eventTypes.map { .init(id: $0.id, name: $0.name) },
				selection: filter.eventType, solves: model.library.solves(),
				key: { [id = filter.sessionID] in id == nil || $0.sessionID == id ? $0.eventType : nil }
			) { show(StatsScope(SolveFilter(eventType: $0, sessionID: filter.sessionID))) }
		case .sessions:
			StatsPicker(
				title: "Sessions",
				options: [.init(id: nil, name: "All sessions")] + model.library.sessions.map { .init(id: $0.id, name: $0.displayName) },
				selection: filter.sessionID, solves: model.library.solves(),
				key: { $0.sessionID }
			) { show(StatsScope(SolveFilter(eventType: event(filter.eventType, in: $0), sessionID: $0))) }
		case .records(let records): RecordsSheet(records: records)
		case .solve(let id): SolveDetailSheet(solveID: id)
		case .average(let title, let time, let solves): AverageDetailSheet(title: title, time: time, solves: solves)
		}
	}

	private func event(_ event: String?, in session: String?) -> String? {
		guard let event, let session else { return event }
		let events = model.library.eventTypes(inSession: session)
		return events.contains(event) ? event : events.first
	}

	private func actions(for filter: SolveFilter) -> StatsActions {
		StatsActions(
			openSolve: { sheet = .solve(id: $0) },
			openRecord: { moment, kind in
				sheet = model.library.statistics(filter).value.flatMap { StatsSheet(moment, kind, in: $0) }
			},
			showRecords: { sheet = .records($0) }
		)
	}
}
