enum Cube333Scrambler {
	private static let minimumDistance = 2
	private static let moveNames = [
		"U", "U2", "U'", "R", "R2", "R'", "F", "F2", "F'",
		"D", "D2", "D'", "L", "L2", "L'", "B", "B2", "B'",
	]
	private static let topOrientations = ["", "Rw", "Rw2", "Rw'", "Fw", "Fw'"]
	private static let frontOrientations = ["", "Uw", "Uw2", "Uw'"]

	static func generate(using random: inout some RandomNumberGenerator) -> (scramble: String, state: TwoPhaseCube) {
		generate(blockedAxis: nil, using: &random)
	}

	static func generateBlind(using random: inout some RandomNumberGenerator) -> (scramble: String, state: TwoPhaseCube) {
		let index = random.int(topOrientations.count * frontOrientations.count)
		let orientation = [
			topOrientations[index / frontOrientations.count],
			frontOrientations[index % frontOrientations.count],
		].filter { !$0.isEmpty }

		let blockedAxis = orientation.first.flatMap { move in ["U", "R", "F"].firstIndex { move.hasPrefix($0) } }
		let (scramble, state) = generate(blockedAxis: blockedAxis, using: &random)
		return (([scramble] + orientation).joined(separator: " "), state)
	}

	private static func generate(
		blockedAxis: Int?,
		using random: inout some RandomNumberGenerator
	) -> (scramble: String, state: TwoPhaseCube) {
		let options = TwoPhaseSolver.Options(isInverted: true, blockedAxis: blockedAxis)
		while true {
			let state = TwoPhaseCube.random(using: &random)
			guard
				!canSolve(state, within: minimumDistance - 1),
				let moves = TwoPhaseSolver.solution(for: state, options: options)
			else {
				continue
			}
			return (moves.map { moveNames[$0] }.joined(separator: " "), state)
		}
	}

	private static func canSolve(_ state: TwoPhaseCube, within length: Int) -> Bool {
		TwoPhaseSolver.solution(for: state, options: .init(maximumLength: length, minimumProbes: 0)) != nil
	}
}
