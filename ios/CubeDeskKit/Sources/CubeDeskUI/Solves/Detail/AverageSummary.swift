import CubeDeskCore

struct AverageSummary: Sendable {
	private static let mostTracePoints = 120
	private static let mostDots = 60

	let time: Double
	let solves: [Solve]
	let droppedIDs: Set<String>
	let trace: [Double?]

	var isSampled: Bool { trace.count > Self.mostDots }

	static func make(_ solves: [Solve], original: [Solve], time: Double) async -> AverageSummary {
		await Task.detached(priority: .userInitiated) {
			let hasChanged = zip(solves, original).contains { $0.time != $1.time }
			let filter = SolveFilter(fromTimerOnly: false)
			let average = hasChanged
				? SolveStatistics(solvesNewestFirst: solves, filter: filter).overallAverage?.time : nil
			let breakdown = AverageBreakdown(solves: solves)
			return AverageSummary(
				time: average ?? time, solves: breakdown.solves,
				droppedIDs: breakdown.droppedBestIDs.union(breakdown.droppedWorstIDs), trace: trace(solves)
			)
		}.value
	}

	private static func trace(_ solves: [Solve]) -> [Double?] {
		let count = min(solves.count, mostTracePoints)
		return (0..<count).reversed().map { position in
			let solve = solves[count == 1 ? 0 : position * (solves.count - 1) / (count - 1)]
			return solve.dnf ? nil : solve.time
		}
	}
}
