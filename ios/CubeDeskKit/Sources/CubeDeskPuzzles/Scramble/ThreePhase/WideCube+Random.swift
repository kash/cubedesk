extension WideCube {
	static func random(using random: inout some RandomNumberGenerator) -> WideCube {
		while true {
			let centers = random.permutation(24)
			let edges = random.permutation(24)
			let cornerOrder = random.permutation(8)
			var twists = (0..<8).map { _ in random.int(3) }
			let excess = twists.reduce(0, +) % 3
			twists[0] = (twists[0] + 3 - excess) % 3

			var corners = SIMD8<UInt8>()
			for index in 0..<8 {
				corners[index] = UInt8(cornerOrder[index] | twists[index] << 4)
			}
			let cube = WideCube(centers: centers, edges: edges, corners: corners)
			if !cube.isSolved {
				return cube
			}
		}
	}
}
