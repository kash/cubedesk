import CubeDeskCore

struct AverageSummary: Sendable {
	private static let mostTracePoints = 120

	let time: Double
	let solves: [Solve]
	let droppedIDs: Set<String>
	let trace: [Double]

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

	private static func trace(_ solves: [Solve]) -> [Double] {
		let finished = solves.filter { !$0.dnf }
		let count = min(finished.count, mostTracePoints)
		return (0..<count).reversed().map { position in
			finished[count == 1 ? 0 : position * (finished.count - 1) / (count - 1)].time
		}
	}
}
