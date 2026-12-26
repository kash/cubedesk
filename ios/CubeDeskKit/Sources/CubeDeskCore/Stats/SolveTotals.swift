struct SolveTotals: Sendable {
	private(set) var dnfCount = 0
	private(set) var plusTwoCount = 0
	private var microseconds: Int64 = 0

	var time: Double { Double(microseconds) / 1_000_000 }

	mutating func add(_ solve: Solve) { change(by: solve, sign: 1) }

	mutating func subtract(_ solve: Solve) { change(by: solve, sign: -1) }

	private mutating func change(by solve: Solve, sign: Int) {
		if solve.dnf { dnfCount += sign }
		if solve.plusTwo { plusTwoCount += sign }
		microseconds += (solve.dnf ? solve.rawTime : solve.time).microseconds * Int64(sign)
	}
}
