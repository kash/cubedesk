public struct AverageStat: Hashable, Sendable {
	public let time: Double
	public let solveCount: Int
	let start: Int

	public var isDNF: Bool { time < 0 }
}
