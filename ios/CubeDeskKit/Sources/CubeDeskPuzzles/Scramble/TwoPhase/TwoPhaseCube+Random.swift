extension TwoPhaseCube {
	static func random(using random: inout some RandomNumberGenerator) -> TwoPhaseCube {
		let cornerOrder = random.permutation(8)
		var edgeOrder = random.permutation(12)
		while Combinatorics.parity(of: edgeOrder) != Combinatorics.parity(of: cornerOrder) {
			edgeOrder = random.permutation(12)
		}
		let twists = orientations(count: 8, base: 3, using: &random)
		let flips = orientations(count: 12, base: 2, using: &random)

		var state = TwoPhaseCube.solved
		for position in 0..<8 {
			state.corners[position] = UInt8(cornerOrder[position] | twists[position] << 4)
		}
		for position in 0..<12 {
			state.edges[position] = UInt8(edgeOrder[position] | flips[position] << 4)
		}
		return state
	}

	private static func orientations(
		count: Int,
		base: Int,
		using random: inout some RandomNumberGenerator
	) -> [Int] {
		let free = (1..<count).map { _ in random.int(base) }
		return free + [(base - free.reduce(0, +) % base) % base]
	}
}
