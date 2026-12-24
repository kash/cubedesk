enum SkewbScrambler {
	private static let scrambleLength = 11
	private static let minimumDistance = 7

	static func generate(using random: inout some RandomNumberGenerator) -> (scramble: String, state: SkewbState) {
		while true {
			let state = SkewbState.random(using: &random)
			guard
				let solution = SkewbSolver.solution(for: state, length: scrambleLength, using: &random),
				!SkewbSolver.canSolve(state, within: minimumDistance - 1, using: &random)
			else {
				continue
			}
			return (scramble(inverting: solution), state)
		}
	}

	private static func scramble(inverting solution: [Int]) -> String {
		var names = ["L", "R", "B", "U"]
		var moves: [String] = []
		for move in solution {
			let face = move >> 1
			let isReversed = move & 1 == 1
			if face == 2 {
				for _ in 0...(move & 1) {
					(names[0], names[1], names[3]) = (names[1], names[3], names[0])
				}
			}
			moves.append(isReversed ? names[face] : names[face] + "'")
		}
		return moves.reversed().joined(separator: " ")
	}
}
