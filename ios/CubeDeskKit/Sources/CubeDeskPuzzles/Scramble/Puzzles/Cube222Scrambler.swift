enum Cube222Scrambler {
	private static let scrambleLength = 11
	private static let minimumDistance = 4

	static func generate(using random: inout some RandomNumberGenerator) -> (scramble: String, state: Cube222State) {
		while true {
			let state = Cube222State.random(using: &random)
			guard
				!Cube222Solver.canSolve(state, within: minimumDistance - 1),
				let scramble = Cube222Solver.scramble(to: state, length: scrambleLength)
			else {
				continue
			}
			return (scramble, state)
		}
	}
}
