import CubeDeskCore
import Foundation

struct SessionOverview: Sendable {
	private static let averageCounts = [100, 12, 5]

	private(set) var solveCount = 0
	private(set) var eventTypes: [String] = []
	private(set) var figure: (name: String, time: Double)?
	private var recent: [Solve] = []
	private var best: Double?

	static func all(solvesNewestFirst solves: [Solve]) -> [String: SessionOverview] {
		var slots: [String: Int] = [:]
		var overviews: [SessionOverview] = []
		var sessionID: String?
		var slot = 0
		for solve in solves {
			guard let id = solve.sessionID else { continue }
			if id != sessionID {
				sessionID = id
				if let known = slots[id] {
					slot = known
				} else {
					slot = overviews.count
					slots[id] = slot
					overviews.append(SessionOverview())
				}
			}
			overviews[slot].add(solve)
		}
		for slot in overviews.indices { overviews[slot].finish() }
		return slots.mapValues { overviews[$0] }
	}

	private mutating func add(_ solve: Solve) {
		solveCount += 1
		if eventTypes.last != solve.eventType, !eventTypes.contains(solve.eventType) {
			eventTypes.append(solve.eventType)
		}
		if solve.eventType != eventTypes[0] { return }
		if recent.count < Self.averageCounts[0] { recent.append(solve) }
		if !solve.dnf, solve.time > 0 { best = min(best ?? .infinity, solve.time) }
	}

	private mutating func finish() {
		if let count = Self.averageCounts.first(where: { $0 <= recent.count }) {
			let statistics = SolveStatistics(
				solvesNewestFirst: recent, filter: SolveFilter(), averageCounts: [count]
			)
			figure = statistics.currentAverage(of: count).map { ("ao\(count)", $0.time) }
		} else {
			figure = best.map { ("best", $0) }
		}
		recent = []
	}
}
