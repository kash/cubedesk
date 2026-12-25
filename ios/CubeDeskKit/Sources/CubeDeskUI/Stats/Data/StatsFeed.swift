import CubeDeskCore
import CubeDeskData
import Observation
import SwiftUI

@MainActor
@Observable
final class StatsFeed {
	private(set) var overviews: [SolveFilter: OverviewReport] = [:]
	private(set) var events: [SolveFilter: EventReport] = [:]

	func reset() {
		overviews = [:]
		events = [:]
	}

	func follow(_ filter: SolveFilter, of model: AppModel) async {
		if filter.eventType == nil {
			await followOverview(filter, of: model)
		} else {
			await followEvent(filter, of: model)
		}
	}

	func prepare(_ ids: [String], of model: AppModel) async {
		guard model.library.isLoaded else { return }
		let solves = model.library.solves(SolveFilter())
		let eventTypes = model.settings.eventTypes
		let all = SolveFilter()
		if overviews[all] == nil {
			let report = await Task.detached(priority: .utility) {
				let statistics = SolveStatistics(solvesNewestFirst: solves, filter: all)
				return OverviewReport(statistics, solves: solves, events: eventTypes)
			}.value
			if Task.isCancelled { return }
			if overviews[all] == nil { overviews[all] = report }
		}
		for filter in ids.map({ SolveFilter(eventType: $0) }) where events[filter] == nil {
			let report = await Task.detached(priority: .utility) {
				EventReport(SolveStatistics(solvesNewestFirst: solves, filter: filter))
			}.value
			if Task.isCancelled { return }
			if events[filter] == nil { events[filter] = report }
		}
	}

	private func followOverview(_ filter: SolveFilter, of model: AppModel) async {
		let live = model.library.statistics(filter)
		await following {
			let solves = model.library.isLoaded ? model.library.solves(filter) : nil
			return (live.value, solves, model.settings.eventTypes)
		} update: { [self] statistics, solves, eventTypes in
			guard let statistics, let solves else { return }
			let report = await Task.detached(priority: .userInitiated) {
				OverviewReport(statistics, solves: solves, events: eventTypes)
			}.value
			if Task.isCancelled { return }
			withAnimation(overviews[filter] == nil ? Motion.fade : Motion.smooth) { overviews[filter] = report }
		}
	}

	private func followEvent(_ filter: SolveFilter, of model: AppModel) async {
		let live = model.library.statistics(filter, averages: Set(EventReport.averageCounts))
		await following {
			(live.value, model.library.isLoaded)
		} update: { [self] statistics, isLoaded in
			guard let statistics, isLoaded else { return }
			let report = await Task.detached(priority: .userInitiated) { EventReport(statistics) }.value
			if Task.isCancelled { return }
			withAnimation(events[filter] == nil ? Motion.fade : Motion.smooth) { events[filter] = report }
		}
	}

	private func following<Value>(
		_ read: @escaping @MainActor () -> Value,
		update: @MainActor (Value) async -> Void
	) async {
		let (changes, signal) = AsyncStream.makeStream(of: Void.self, bufferingPolicy: .bufferingNewest(1))
		signal.yield()
		for await _ in changes {
			await update(withObservationTracking(read) { signal.yield() })
		}
	}
}
