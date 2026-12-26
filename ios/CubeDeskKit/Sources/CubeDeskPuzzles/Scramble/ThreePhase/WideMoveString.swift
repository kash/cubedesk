enum WideMoveString {
	private static let turnedRotations = [35, 1, 34, 2, 4, 6, 22, 5, 19]

	static func inverted(solution: [Int], start: PhaseOneSolution, solvedRotation: Int) -> String {
		let rotations = WideRotations.shared
		var rotation = start.alignment.rotation
		func translate(_ move: Int) -> Int {
			let rotated = rotations.move(move, rotatedBy: rotation)
			guard rotated >= 27 else {
				return rotated
			}
			rotation = rotations.product(rotation, turnedRotations[rotated - 27])
			return rotated - 9
		}

		let alignedStart = start.length + start.alignment.turns.count
		let moves = solution.prefix(start.length) + solution.dropFirst(alignedStart).map(translate)
		rotation = rotations.product(rotations.inverses[rotation], solvedRotation)
		return simplified(moves.reversed().map { translate($0 / 3 * 3 + 2 - $0 % 3) })
	}

	private static func simplified(_ moves: [Int]) -> String {
		var names: [String] = []
		var axis = 0
		var powers = [0, 0, 0]
		func addTurns() {
			for layer in 0..<3 where powers[layer] % 4 != 0 {
				names.append(WideMoves.names[layer * 9 + axis * 3 + powers[layer] % 4 - 1])
			}
			powers = [0, 0, 0]
		}

		for move in moves {
			if axis != move / 3 % 3 {
				addTurns()
				axis = move / 3 % 3
			}
			powers[move / 9] += move % 3 + 1
		}
		addTurns()
		return names.joined(separator: " ")
	}
}
