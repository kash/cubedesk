import CubeDeskCore

struct PersonalRecords: Sendable {
	private(set) var solveIDs: Set<String> = []

	init(solvesNewestFirst solves: [Solve] = []) {
		var best: [String: Double] = [:]
		for solve in solves.reversed() where !solve.dnf && solve.time > 0 {
			guard let record = best[solve.eventType] else {
				best[solve.eventType] = solve.time
				continue
			}
			if solve.time < record {
				best[solve.eventType] = solve.time
				solveIDs.insert(solve.id)
			}
		}
	}

	func contains(_ solve: Solve) -> Bool {
		solveIDs.contains(solve.id)
	}
}
