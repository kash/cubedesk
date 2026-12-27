enum MoveDistances {
	static func build(
		count: Int, goals: [Int] = [0], moves: [Int], turn: (Int, Int) -> Int
	) -> [UInt8] {
		var steps = [UInt8](repeating: .max, count: count)
		var queue = goals
		queue.reserveCapacity(count)
		for goal in goals { steps[goal] = 0 }
		var head = 0
		while head < queue.count && queue.count < count {
			let state = queue[head]
			let depth = steps[state] + 1
			head += 1
			for move in moves {
				let next = turn(state, move)
				if steps[next] == .max {
					steps[next] = depth
					queue.append(next)
				}
			}
		}
		return steps
	}
}
