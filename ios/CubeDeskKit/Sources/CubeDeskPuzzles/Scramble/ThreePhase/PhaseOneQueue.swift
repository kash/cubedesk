struct PhaseOneQueue {
	private static let capacity = 500
	private var solutions: [PhaseOneSolution] = []

	var sorted: [PhaseOneSolution] {
		solutions.enumerated()
			.sorted { ($0.element.value, $0.offset) < ($1.element.value, $1.offset) }
			.map(\.element)
	}

	mutating func insert(_ solution: PhaseOneSolution) {
		guard solutions.count == Self.capacity else {
			push(solution)
			return
		}
		let worst = popWorst()
		push(worst.value > solution.value ? solution : worst)
	}

	private mutating func push(_ solution: PhaseOneSolution) {
		var index = solutions.count
		solutions.append(solution)
		while index > 0 {
			let parent = (index - 1) / 2
			if solution.value <= solutions[parent].value {
				break
			}
			solutions[index] = solutions[parent]
			index = parent
		}
		solutions[index] = solution
	}

	private mutating func popWorst() -> PhaseOneSolution {
		let worst = solutions[0]
		let last = solutions.removeLast()
		var index = 0
		while index * 2 + 1 < solutions.count {
			var child = index * 2 + 1
			if child + 1 < solutions.count && solutions[child + 1].value > solutions[child].value {
				child += 1
			}
			if solutions[child].value < last.value {
				break
			}
			solutions[index] = solutions[child]
			index = child
		}
		solutions[index] = last
		return worst
	}
}
