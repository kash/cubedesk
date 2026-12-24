struct WideCube: Sendable {
	private static let faces: [UInt8] = [0, 3, 2, 5, 1, 4]

	private(set) var centers: SIMD32<UInt8>
	private(set) var edges: SIMD32<UInt8>
	private(set) var corners: SIMD8<UInt8>

	init(centers: [Int], edges: [Int], corners: SIMD8<UInt8>) {
		self.centers = SIMD32()
		self.edges = SIMD32()
		self.corners = corners
		for index in 0..<24 {
			self.centers[index] = Self.faces[centers[index] / 4]
			self.edges[index] = UInt8(edges[index])
		}
	}

	mutating func apply(_ move: Int) {
		let moves = WideMoves.shared
		centers = Self.permute(centers, by: moves.centerSources, row: move)
		edges = Self.permute(edges, by: moves.edgeSources, row: move)
		corners = TwoPhaseCube.multiplyCorners(corners, TwoPhaseMoves.cubies[move % 18].corners)
	}

	mutating func applyToCentersAndEdges(_ move: Int) {
		let moves = WideMoves.shared
		centers = Self.permute(centers, by: moves.centerSources, row: move)
		edges = Self.permute(edges, by: moves.edgeSources, row: move)
	}

	func axisMask(_ axis: Int) -> Int {
		mask { centers[$0] % 3 == axis }
	}

	var oppositeMask: Int {
		mask { index in
			index < 16 ? centers[index] % 3 != centers[15] % 3 : centers[index] != centers[23]
		}
	}

	var hasOddEdges: Bool {
		var parity = 0
		var seen = 0
		for index in 0..<24 {
			parity ^= (seen >> Int(edges[index])).nonzeroBitCount & 1
			seen |= 1 << Int(edges[index])
		}
		return parity == 1
	}

	var hasOddCorners: Bool {
		Combinatorics.parity(of: (0..<8).map { Int(corners[$0] & 0xf) }) == 1
	}

	var solvedRotation: Int {
		let rotations = WideRotations.shared
		return (0..<WideRotations.count).first { rotation in
			(0..<24).allSatisfy { index in
				Self.faces[index / 4] == centers[Int(rotations.sources.base[rotation * 24 + index])]
			}
		} ?? 0
	}

	private func mask(where isIncluded: (Int) -> Bool) -> Int {
		var mask = 0
		for index in 0..<24 where isIncluded(index) {
			mask |= 1 << index
		}
		return mask
	}

	@inline(__always)
	private static func permute(_ pieces: SIMD32<UInt8>, by sources: LookupTable<UInt8>, row: Int) -> SIMD32<UInt8> {
		var result = SIMD32<UInt8>()
		for index in 0..<24 {
			result[index] = pieces[sources[row * 24 + index]]
		}
		return result
	}
}
