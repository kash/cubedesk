import CubeDeskCore
import Foundation

struct SessionOverview: Sendable {
	private static let recentCount = 30

	private(set) var solveCount = 0
	private(set) var eventTypes: [String] = []
	private(set) var lastSolve: Date?
	private(set) var recentTimes: [Double] = []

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
		return slots.mapValues { overviews[$0] }
	}

	private mutating func add(_ solve: Solve) {
		solveCount += 1
		lastSolve = lastSolve ?? solve.startedAt
		if eventTypes.last != solve.eventType, !eventTypes.contains(solve.eventType) {
			eventTypes.append(solve.eventType)
		}
		if recentTimes.count < Self.recentCount, !solve.dnf, solve.time > 0, solve.eventType == eventTypes.first {
			recentTimes.append(solve.time)
		}
	}
}
