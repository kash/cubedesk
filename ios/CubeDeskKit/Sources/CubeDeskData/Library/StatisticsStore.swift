import CubeDeskCore
import Observation

@MainActor
@Observable
public final class LiveStatistics {
	public let filter: SolveFilter
	public internal(set) var value: SolveStatistics?

	@ObservationIgnored var averageCounts: Set<Int>
	@ObservationIgnored var generation = 0
	@ObservationIgnored var lastUse = 0
	@ObservationIgnored var isStale = false
	@ObservationIgnored var changesDuringRebuild: [SolveIndex.Change]?

	init(filter: SolveFilter, averageCounts: Set<Int>) {
		self.filter = filter
		self.averageCounts = averageCounts
	}

	public var isUpToDate: Bool { value != nil && changesDuringRebuild == nil && !isStale }
}

@MainActor
final class StatisticsStore {
	private static let capacity = 12
	private static let incrementalLimit = 50
	private static let defaultAverages: Set<Int> = [5, 12, 100]

	private var entries: [SolveFilter: LiveStatistics] = [:]
	private var uses = 0
	private let solves: (SolveFilter) -> [Solve]

	init(solves: @escaping (SolveFilter) -> [Solve]) {
		self.solves = solves
	}

	func live(_ filter: SolveFilter, averages: Set<Int>) -> LiveStatistics {
		uses += 1
		let entry = entries[filter] ?? add(filter)
		entry.lastUse = uses
		let missing = averages.subtracting(entry.averageCounts)
		if !missing.isEmpty || entry.isStale || entry.generation == 0 {
			entry.averageCounts.formUnion(missing)
			rebuild(entry)
		}
		return entry
	}

	func apply(_ changes: [SolveIndex.Change]) {
		for entry in entries.values {
			let relevant = changes.filter { change in
				change.old.map(entry.filter.matches) == true || change.new.map(entry.filter.matches) == true
			}
			if relevant.isEmpty || entry.isStale { continue }
			if relevant.count > Self.incrementalLimit {
				rebuild(entry)
			} else if entry.changesDuringRebuild != nil {
				entry.changesDuringRebuild?.append(contentsOf: relevant)
			} else if !entry.update(with: relevant) {
				rebuild(entry)
			}
		}
	}

	func invalidate() {
		for entry in entries.values {
			if entry.lastUse > uses - Self.capacity { rebuild(entry) } else { entry.isStale = true }
		}
	}

	private func add(_ filter: SolveFilter) -> LiveStatistics {
		if entries.count >= Self.capacity, let oldest = entries.values.min(by: { $0.lastUse < $1.lastUse }) {
			entries[oldest.filter] = nil
		}
		let entry = LiveStatistics(filter: filter, averageCounts: Self.defaultAverages)
		entries[filter] = entry
		return entry
	}

	private func rebuild(_ entry: LiveStatistics) {
		entry.generation += 1
		entry.isStale = false
		entry.changesDuringRebuild = []
		let generation = entry.generation
		let filter = entry.filter
		let counts = entry.averageCounts
		let solves = solves(filter)
		Task {
			let value = await Self.build(solves, filter: filter, averageCounts: counts)
			guard entry.generation == generation else { return }
			let retired = entry.value
			let changes = entry.changesDuringRebuild ?? []
			entry.changesDuringRebuild = nil
			entry.value = value
			if !entry.update(with: changes) { rebuild(entry) }
			Task.detached(priority: .utility) { _ = retired }
		}
	}

	private nonisolated static func build(
		_ solves: [Solve], filter: SolveFilter, averageCounts: Set<Int>
	) async -> SolveStatistics {
		await Task.detached(priority: .userInitiated) {
			SolveStatistics(solvesNewestFirst: solves, filter: filter, averageCounts: averageCounts)
		}.value
	}
}

extension LiveStatistics {
	fileprivate func update(with changes: [SolveIndex.Change]) -> Bool {
		guard var statistics = value else { return false }
		value = nil
		for change in changes {
			let isApplied =
				switch (change.old, change.new) {
				case (let old?, let new?): statistics.replace(old, with: new)
				case (let old?, nil): statistics.remove(old)
				case (nil, let new?): statistics.insert(new)
				case (nil, nil): true
				}
			if !isApplied {
				value = statistics
				return false
			}
		}
		value = statistics
		return true
	}
}
