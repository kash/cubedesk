// Ported from TwoByTwoSolver in TNoodle (https://github.com/thewca/tnoodle-lib), GPL-3.0.
struct Cube222Solver {
	private static let moveNames = ["U", "U2", "U'", "R", "R2", "R'", "F", "F2", "F'"]

	private let tables = Cube222Tables.shared
	private var moves: [Int] = []
	private var bestMoves: [Int] = []
	private var bestCost = Int.max

	static func canSolve(_ state: Cube222State, within length: Int) -> Bool {
		(0...length).contains { shorter in
			var solver = Cube222Solver()
			return solver.search(state.permutation, state.orientation, remaining: shorter, lastFace: -1)
		}
	}

	static func scramble(to state: Cube222State, length: Int) -> String? {
		var solver = Cube222Solver()
		guard solver.search(state.permutation, state.orientation, remaining: length, lastFace: -1) else {
			return nil
		}
		return solver.bestMoves
			.reversed()
			.map { moveNames[$0 / 3 * 3 + 2 - $0 % 3] }
			.joined(separator: " ")
	}

	private mutating func search(_ permutation: Int, _ orientation: Int, remaining: Int, lastFace: Int) -> Bool {
		if remaining == 0 {
			guard permutation == 0 && orientation == 0 else {
				return false
			}
			let cost = Cube222Ergonomics.cost(ofReversed: moves[...], grip: 0)
			if cost < bestCost {
				bestCost = cost
				bestMoves = moves
			}
			return true
		}

		var found = false
		for face in 0..<3 where face != lastFace {
			for move in (face * 3)..<(face * 3 + 3) {
				let nextPermutation = tables.permutationMoves[permutation * Cube222Tables.moveCount + move]
				let nextOrientation = tables.orientationMoves[orientation * Cube222Tables.moveCount + move]
				guard
					tables.permutationDistances[nextPermutation] < remaining,
					tables.orientationDistances[nextOrientation] < remaining
				else {
					continue
				}
				moves.append(move)
				if search(nextPermutation, nextOrientation, remaining: remaining - 1, lastFace: face) {
					found = true
				}
				moves.removeLast()
			}
		}
		return found
	}
}
