import CubeDeskCore
import CubeDeskData
import Observation
import SwiftUI

@MainActor
@Observable
final class StatsFeed {
	private struct Stamp: Equatable {
		let revision: Int
		let day: Date
		var eventTypes: [EventType] = []
	}

	private(set) var overviews: [SolveFilter: OverviewReport] = [:]
	private(set) var events: [SolveFilter: EventReport] = [:]
	@ObservationIgnored private var stamps: [SolveFilter: Stamp] = [:]

	func reset() {
		overviews = [:]
		events = [:]
		stamps = [:]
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
		let current = model.settings.currentEvent.id
		await prepareEvents(ids.filter { $0 == current }, of: model)
		await prepareOverview(of: model)
		await prepareEvents(ids.filter { $0 != current }, of: model)
	}

	private func prepareOverview(of model: AppModel) async {
		let all = SolveFilter()
		if Task.isCancelled || overviews[all] != nil { return }
		let solves = model.library.solves(all)
		let stamp = stamp(all, of: model, eventTypes: model.settings.eventTypes)
		let report = await Task.detached(priority: .utility) {
			let statistics = SolveStatistics(solvesNewestFirst: solves, filter: all)
			return OverviewReport(statistics, solves: solves, events: stamp.eventTypes)
		}.value
		if Task.isCancelled || overviews[all] != nil { return }
		overviews[all] = report
		stamps[all] = stamp
	}

	private func prepareEvents(_ ids: [String], of model: AppModel) async {
		let averages = Set(EventReport.averageCounts)
		for filter in ids.map({ SolveFilter(eventType: $0) }) {
			if Task.isCancelled { return }
			if events[filter] != nil { continue }
			let solves = model.library.solves(filter)
			let stamp = stamp(filter, of: model)
			let report = await Task.detached(priority: .utility) {
				EventReport(SolveStatistics(solvesNewestFirst: solves, filter: filter, averageCounts: averages))
			}.value
			if Task.isCancelled { return }
			if events[filter] == nil {
				events[filter] = report
				stamps[filter] = stamp
			}
		}
	}

	private func followOverview(_ filter: SolveFilter, of model: AppModel) async {
		await following { [self] in
			let live = model.library.statistics(filter)
			let solves = model.library.isLoaded ? model.library.solves(filter) : nil
			let stamp = stamp(filter, of: model, eventTypes: model.settings.eventTypes)
			return (live.isUpToDate ? live.value : nil, solves, stamp)
		} update: { [self] statistics, solves, stamp in
			guard let statistics, let solves, overviews[filter] == nil || stamps[filter] != stamp else { return }
			let report = await Task.detached(priority: .userInitiated) {
				OverviewReport(statistics, solves: solves, events: stamp.eventTypes)
			}.value
			if Task.isCancelled { return }
			withAnimation(overviews[filter] == nil ? Motion.fade : Motion.smooth) { overviews[filter] = report }
			stamps[filter] = stamp
		}
	}

	private func followEvent(_ filter: SolveFilter, of model: AppModel) async {
		let averages = Set(EventReport.averageCounts)
		await following { [self] in
			let live = model.library.statistics(filter, averages: averages)
			return (live.isUpToDate ? live.value : nil, model.library.isLoaded, stamp(filter, of: model))
		} update: { [self] statistics, isLoaded, stamp in
			guard let statistics, isLoaded, events[filter] == nil || stamps[filter] != stamp else { return }
			let report = await Task.detached(priority: .userInitiated) { EventReport(statistics) }.value
			if Task.isCancelled { return }
			withAnimation(events[filter] == nil ? Motion.fade : Motion.smooth) { events[filter] = report }
			stamps[filter] = stamp
		}
	}

	private func stamp(_ filter: SolveFilter, of model: AppModel, eventTypes: [EventType] = []) -> Stamp {
		let day = Calendar.current.startOfDay(for: .now)
		return Stamp(revision: model.library.revision(filter), day: day, eventTypes: eventTypes)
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
