enum Square1Scrambler {
	private static let minimumDistance = 11

	static func generate(using random: inout some RandomNumberGenerator) -> (scramble: String, state: Square1State) {
		while true {
			let state = Square1State.random(using: &random)
			guard
				let solution = Square1Solver.solution(for: state),
				!Square1ShortSolver.canSolve(state, within: minimumDistance - 1)
			else {
				continue
			}
			return (scramble(inverting: solution), state)
		}
	}

	private static func scramble(inverting solution: [Int]) -> String {
		var parts: [String] = []
		var top = 0
		var bottom = 0
		func addTurn() {
			if top != 0 || bottom != 0 {
				parts.append("(\(top),\(bottom))")
			}
			top = 0
			bottom = 0
		}

		for move in solution.reversed() {
			if move > 0 {
				top = move >= 6 ? 12 - move : -move
			} else if move < 0 {
				bottom = move <= -6 ? 12 + move : move
			} else {
				addTurn()
				parts.append("/")
			}
		}
		addTurn()
		return parts.joined(separator: " ")
	}
}
