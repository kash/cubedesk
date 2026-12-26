struct Cube222State: Equatable, Sendable {
	static let permutationCount = 5040
	static let orientationCount = 729

	var permutation: Int
	var orientation: Int

	static func random(using random: inout some RandomNumberGenerator) -> Cube222State {
		let permutation = random.int(permutationCount)
		return Cube222State(permutation: permutation, orientation: random.int(orientationCount))
	}
}
