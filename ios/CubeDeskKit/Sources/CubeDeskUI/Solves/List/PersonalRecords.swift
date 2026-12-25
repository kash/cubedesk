import CubeDeskCore

struct PersonalRecords: Equatable, Sendable {
	private(set) var standing: Set<String> = []
	private(set) var beaten: Set<String> = []

	init(solvesNewestFirst solves: [Solve] = []) {
		var best: [String: (time: Double, id: String, isFirst: Bool)] = [:]
		for solve in solves.reversed() where !solve.dnf && solve.time > 0 {
			guard let record = best[solve.eventType] else {
				best[solve.eventType] = (solve.time, solve.id, true)
				continue
			}
			if solve.time < record.time {
				if !record.isFirst { beaten.insert(record.id) }
				best[solve.eventType] = (solve.time, solve.id, false)
			}
		}
		standing = Set(best.values.lazy.filter { !$0.isFirst }.map(\.id))
	}
}
