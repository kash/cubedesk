enum Cube444Scrambler {
	static func generate(using random: inout some RandomNumberGenerator) -> (scramble: String, state: WideCube) {
		while true {
			let state = WideCube.random(using: &random)
			if let scramble = ThreePhaseSolver.scramble(to: state) {
				return (scramble, state)
			}
		}
	}
}
