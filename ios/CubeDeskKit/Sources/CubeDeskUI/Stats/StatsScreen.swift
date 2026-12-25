import CubeDeskCore
import CubeDeskData
import SwiftUI

struct StatsScreen: View {
	private enum Selection: Hashable {
		case current
		case all
		case event(String)
	}

	@Environment(AppModel.self) private var model
	@Environment(\.verticalSizeClass) private var height
	@Environment(\.dynamicTypeSize) private var typeSize
	@State private var feed = StatsFeed()
	@State private var selection = Selection.current
	@State private var sheet: StatsSheet?
	@State private var scroll = ScrollPosition(edge: .top)

	private var events: [EventType] {
		let current = model.settings.currentEvent
		var events = model.library.eventsSolved.compactMap { model.settings.event(id: $0.eventType) }
		if !events.contains(current), model.library.count(SolveFilter(eventType: current.id)) > 0 {
			events.append(current)
		}
		return events
	}

	private var usesTwoColumns: Bool { height == .compact && !typeSize.isAccessibilitySize }

	private var isEmpty: Bool { model.library.isLoaded && model.library.count() == 0 }

	var body: some View {
		let events = events
		let event = selectedEvent(in: events)
		NavigationStack {
			ScrollView {
				ZStack(alignment: .top) { content(event) }
					.frame(maxWidth: .infinity)
					.padding(.horizontal, Spacing.l)
					.padding(.top, Spacing.s)
					.padding(.bottom, Spacing.xxl)
			}
			.scrollPosition($scroll)
			.background(Palette.canvas)
			.navigationTitle(isEmpty ? "Stats" : event?.name ?? "All events")
			.overlay { if isEmpty { StatsEmpty { model.tab = .timer } } }
			.safeAreaInset(edge: .bottom, spacing: 0) {
				if !usesTwoColumns, !events.isEmpty {
					eventBar(events, selected: event)
						.glass()
						.padding(.horizontal, Spacing.l)
						.padding(.bottom, Spacing.s)
				}
			}
			.toolbar {
				if usesTwoColumns, !events.isEmpty {
					ToolbarItem(placement: .principal) { eventBar(events, selected: event) }
				}
			}
		}
		.environment(\.timerFont, TimerFont(family: model.settings.device.timerFont))
		.environment(\.usesTwoColumns, usesTwoColumns)
		.environment(\.statsActions, actions(for: event))
		.sheet(item: $sheet) { sheet in
			switch sheet {
			case .solve(let id): SolveDetailSheet(solveID: id)
			case .average(let title, let time, let solves):
				AverageDetailSheet(title: title, time: time, solves: solves)
			}
		}
		.task(id: event?.id) {
			if let event {
				await feed.followEvent(event.id, of: model)
			} else {
				await feed.followOverview(of: model)
			}
		}
		.task(id: model.library.isLoaded) {
			try? await Task.sleep(for: .milliseconds(500))
			if Task.isCancelled { return }
			await feed.prepare(events.map(\.id), of: model)
		}
		.onChange(of: model.settings.eventType) { selection = .current }
		.onChange(of: model.library.isLoaded) { _, isLoaded in if !isLoaded { feed.reset() } }
	}

	private func select(_ selection: Selection) {
		withAnimation(Motion.snappy) { self.selection = selection }
		scroll.scrollTo(edge: .top)
	}

	private func eventBar(_ events: [EventType], selected: EventType?) -> some View {
		EventBar(events: events, selection: selected?.id) { id in
			select(id.map(Selection.event) ?? .all)
		}
	}

	@ViewBuilder private func content(_ event: EventType?) -> some View {
		if isEmpty {
			EmptyView()
		} else if let event {
			if let report = feed.events[event.id] {
				EventPage(event: event, report: report).transition(.opacity)
			} else {
				StatsLoading()
			}
		} else if let report = feed.overview {
			OverviewPage(report: report) { select(.event($0.id)) }.transition(.opacity)
		} else {
			StatsLoading()
		}
	}

	private func selectedEvent(in events: [EventType]) -> EventType? {
		let id: String? =
			switch selection {
			case .current: model.settings.eventType
			case .all: nil
			case .event(let id): id
			}
		return events.first { $0.id == id }
	}

	private func actions(for event: EventType?) -> StatsActions {
		StatsActions(
			openSolve: { sheet = .solve(id: $0) },
			openAverage: { kind, count in
				guard let event else { return }
				let filter = SolveFilter(eventType: event.id)
				guard let statistics = model.library.statistics(filter).value else { return }
				sheet = StatsSheet(kind, of: count, in: statistics)
			}
		)
	}
}
