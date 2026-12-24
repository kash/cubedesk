enum PyraminxScrambler {
	private static let scrambleLength = 11
	private static let minimumDistance = 6
	private static let inverseMoveNames = ["U'", "U", "L'", "L", "R'", "R", "B'", "B"]
	private static let tipNames = [["u", "u'"], ["l", "l'"], ["r", "r'"], ["b", "b'"]]

	static func generate(using random: inout some RandomNumberGenerator) -> (scramble: String, state: PyraminxState) {
		while true {
			let state = PyraminxState.random(using: &random)
			guard
				let solution = PyraminxSolver.solution(for: state, length: scrambleLength, using: &random),
				!PyraminxSolver.canSolve(state, within: minimumDistance - 1, using: &random)
			else {
				continue
			}

			let turns = solution.reversed().map { inverseMoveNames[$0] }
			let tips = zip(tipNames, state.tipTwists).compactMap { names, twist in
				twist > 0 ? names[twist - 1] : nil
			}
			return ((turns + tips).joined(separator: " "), state)
		}
	}
}
