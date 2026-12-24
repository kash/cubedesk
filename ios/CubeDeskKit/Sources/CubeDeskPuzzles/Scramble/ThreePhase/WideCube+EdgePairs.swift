extension WideCube {
	private static let pairPositions = [0, 2, 4, 6, 1, 3, 7, 5, 8, 9, 10, 11]

	var edgePairs: (edges: [UInt8], isOdd: Bool) {
		let partners = Self.pairPositions.map { Int(edges[$0 + 12]) % 12 }
		var positions = [UInt8](repeating: 0, count: 12)
		for (position, partner) in partners.enumerated() {
			positions[partner] = UInt8(position)
		}
		let pairs = Self.pairPositions.map { positions[Int(edges[$0]) % 12] }
		return (pairs, Combinatorics.parity(of: partners) == 0)
	}

	func reducedCenterState(hasOddEdgePairs: Bool) -> Int {
		let axes = [0, 8, 16].map { centers[$0] % 3 }
		let isMirrored = ((axes[0] > axes[1]) != (axes[1] > axes[2])) == (axes[0] > axes[2])
		var mask = 0
		for index in 0..<24 {
			let isFront = centers[index] / 3 == 0
			if isFront != (index >= 16 && isMirrored) {
				mask |= 1 << index
			}
		}
		let parity = [isMirrored, hasOddEdgePairs, hasOddCorners].count { $0 } % 2
		return ReducedCenterTables.state(of: mask, parity: parity)
	}
}
