import CubeDeskCore
import CubeDeskData
import Observation
import SwiftUI

@MainActor
@Observable
final class StatsFeed {
	private(set) var overview: OverviewReport?
	private(set) var events: [String: EventReport] = [:]

	func reset() {
		overview = nil
		events = [:]
	}

	func followOverview(of model: AppModel) async {
		let live = model.library.statistics(SolveFilter())
		await following {
			let solves = model.library.isLoaded ? model.library.solves(SolveFilter()) : nil
			return (live.value, solves, model.settings.eventTypes)
		} update: { [self] statistics, solves, eventTypes in
			guard let statistics, let solves else { return }
			let report = await Task.detached(priority: .userInitiated) {
				OverviewReport(statistics, solves: solves, events: eventTypes)
			}.value
			if Task.isCancelled { return }
			withAnimation(overview == nil ? Motion.fade : Motion.snappy) { overview = report }
		}
	}

	func followEvent(_ id: String, of model: AppModel) async {
		let live = model.library.statistics(SolveFilter(eventType: id), averages: Set(EventReport.averageCounts))
		await following {
			(live.value, model.library.isLoaded)
		} update: { [self] statistics, isLoaded in
			guard let statistics, isLoaded else { return }
			let report = await Task.detached(priority: .userInitiated) { EventReport(statistics) }.value
			if Task.isCancelled { return }
			withAnimation(events[id] == nil ? Motion.fade : Motion.snappy) { events[id] = report }
		}
	}

	func prepare(_ ids: [String], of model: AppModel) async {
		guard model.library.isLoaded else { return }
		let solves = model.library.solves(SolveFilter())
		let eventTypes = model.settings.eventTypes
		if overview == nil {
			let report = await Task.detached(priority: .utility) {
				let statistics = SolveStatistics(solvesNewestFirst: solves, filter: SolveFilter())
				return OverviewReport(statistics, solves: solves, events: eventTypes)
			}.value
			if Task.isCancelled { return }
			if overview == nil { overview = report }
		}
		for id in ids where events[id] == nil {
			let report = await Task.detached(priority: .utility) {
				EventReport(SolveStatistics(solvesNewestFirst: solves, filter: SolveFilter(eventType: id)))
			}.value
			if Task.isCancelled { return }
			if events[id] == nil { events[id] = report }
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
