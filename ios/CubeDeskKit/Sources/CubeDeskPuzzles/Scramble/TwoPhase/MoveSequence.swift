struct MoveSequence {
	private(set) var moves: [Int] = []

	mutating func append(_ move: Int) {
		if let last = moves.last, last / 3 == move / 3 {
			merge(move, at: moves.count - 1)
			return
		}
		if
			moves.count > 1,
			let last = moves.last,
			last / 3 % 3 == move / 3 % 3,
			moves[moves.count - 2] / 3 == move / 3
		{
			merge(move, at: moves.count - 2)
			return
		}
		moves.append(move)
	}

	private mutating func merge(_ move: Int, at index: Int) {
		let power = (move % 3 + moves[index] % 3 + 1) % 4
		if power == 3 {
			moves.remove(at: index)
		} else {
			moves[index] = move / 3 * 3 + power
		}
	}
}
