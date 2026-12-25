struct RecordHistory: Sendable {
	enum Goal: Sendable {
		case lowest, highest
	}

	struct Record: Sendable {
		let value: Double
		let index: Int
	}

	private let goal: Goal
	private let newestWinsTies: Bool
	private(set) var records: [Record] = []

	init(goal: Goal, newestWinsTies: Bool) {
		self.goal = goal
		self.newestWinsTies = newestWinsTies
	}

	var current: Record? { records.last }

	@inline(__always)
	mutating func consider(_ value: Double, at index: Int) {
		if let current = records.last {
			let isBetter = goal == .lowest ? value < current.value : value > current.value
			guard isBetter || (newestWinsTies && value == current.value) else { return }
		}
		records.append(Record(value: value, index: index))
	}

	mutating func rewind(to count: Int) {
		while let last = records.last, last.index >= count { records.removeLast() }
	}
}
