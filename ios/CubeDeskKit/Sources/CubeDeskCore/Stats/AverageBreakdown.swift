public struct AverageBreakdown: Sendable {
	public let solves: [Solve]
	public let droppedBestIDs: Set<String>
	public let droppedWorstIDs: Set<String>

	public init(solves: [Solve]) {
		self.solves = solves
		let drop = TrimmedMean.dropCount(for: solves.count)
		let ranked = solves.enumerated().sorted { first, second in
			let firstTime = SolveHistory.time(of: first.element)
			let secondTime = SolveHistory.time(of: second.element)
			return firstTime == secondTime ? first.offset < second.offset : firstTime < secondTime
		}
		droppedBestIDs = Set(ranked.prefix(drop).map(\.element.id))
		droppedWorstIDs = Set(ranked.suffix(drop).map(\.element.id))
	}

	public func isDropped(_ solve: Solve) -> Bool {
		droppedBestIDs.contains(solve.id) || droppedWorstIDs.contains(solve.id)
	}
}
