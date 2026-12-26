struct PyraminxState: Equatable, Sendable {
	static let edgePermutationCount = 720
	static let edgeOrientationCount = 32
	static let cornerOrientationCount = 81
	static let tipCount = 81

	var edgePermutation: Int
	var edgeOrientation: Int
	var cornerOrientation: Int
	var tips: Int

	var tipTwists: [Int] {
		[tips / 27, tips / 9 % 3, tips / 3 % 3, tips % 3]
	}

	static func random(using random: inout some RandomNumberGenerator) -> PyraminxState {
		var edgePermutation = random.int(edgePermutationCount)
		while PyraminxTables.shared.permutationDistances[edgePermutation] == -1 {
			edgePermutation = random.int(edgePermutationCount)
		}
		let edgeOrientation = random.int(edgeOrientationCount)
		let cornerOrientation = random.int(cornerOrientationCount)
		return PyraminxState(
			edgePermutation: edgePermutation,
			edgeOrientation: edgeOrientation,
			cornerOrientation: cornerOrientation,
			tips: random.int(tipCount)
		)
	}
}
