struct SkewbState: Equatable, Sendable {
	static let permutationCount = 4320
	static let twistCount = 2187
	private static let permutationTwists = [0, 1, 2, 0, 2, 1, 1, 2, 0, 2, 1, 0]

	var permutation: Int
	var twist: Int

	var isSolvable: Bool {
		Self.permutationTwists[permutation % 12] == (twist + twist / 3 + twist / 9 + twist / 27) % 3
	}

	static func random(using random: inout some RandomNumberGenerator) -> SkewbState {
		var state = SkewbState(permutation: random.int(permutationCount), twist: random.int(twistCount))
		while !state.isSolvable {
			state.twist = random.int(twistCount)
		}
		return state
	}
}
