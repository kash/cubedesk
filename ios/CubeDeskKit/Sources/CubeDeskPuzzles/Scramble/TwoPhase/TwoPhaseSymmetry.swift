struct TwoPhaseSymmetry: Sendable {
	static let shared = TwoPhaseSymmetry()
	static let count = 16

	let products: LookupTable<UInt8>
	let quotients: LookupTable<UInt8>
	let moves: LookupTable<UInt8>
	let phaseTwoMoves: LookupTable<UInt8>
	let evenMoves: LookupTable<UInt8>
	private let cubies: [TwoPhaseCube]

	private init() {
		products = LookupTable(count: Self.count * Self.count)
		quotients = LookupTable(count: Self.count * Self.count)
		moves = LookupTable(count: Self.count * TwoPhaseMoves.count)
		phaseTwoMoves = LookupTable(count: Self.count * TwoPhaseMoves.count)
		evenMoves = LookupTable(count: TwoPhaseMoves.count * 8)
		cubies = Self.symmetryCubies()

		for a in 0..<Self.count {
			for b in 0..<Self.count {
				let product = a ^ b ^ (0x14ab4 >> b & a << 1 & 2)
				products[a << 4 | b] = product
				quotients[product << 4 | b] = a
			}
		}

		for symmetry in 0..<Self.count {
			for move in 0..<TwoPhaseMoves.count {
				let conjugate = conjugateCorners(TwoPhaseMoves.cubies[move].corners, by: quotients[symmetry])
				guard let match = TwoPhaseMoves.cubies.firstIndex(where: { $0.corners == conjugate }) else {
					continue
				}
				moves[symmetry * TwoPhaseMoves.count + move] = match
				if symmetry % 2 == 0 {
					evenMoves[move << 3 | symmetry >> 1] = match
				}
			}
			for (index, move) in TwoPhaseMoves.phaseTwoOrder.enumerated() {
				let match = moves[symmetry * TwoPhaseMoves.count + move]
				phaseTwoMoves[symmetry * TwoPhaseMoves.count + index] =
					TwoPhaseMoves.phaseTwoOrder.firstIndex(of: match) ?? 0
			}
		}
	}

	func conjugate(_ state: TwoPhaseCube, by symmetry: Int) -> TwoPhaseCube {
		TwoPhaseCube(
			corners: conjugateCorners(state.corners, by: symmetry),
			edges: conjugateEdges(state.edges, by: symmetry)
		)
	}

	func conjugateCorners(_ corners: SIMD8<UInt8>, by symmetry: Int) -> SIMD8<UInt8> {
		let inverse = cubies[quotients[symmetry]].corners
		let forward = cubies[symmetry].corners
		var result = SIMD8<UInt8>()
		for index in 0..<8 {
			let corner = corners[Int(forward[index] & 0xf)]
			let mapped = inverse[Int(corner & 0xf)]
			let twist = mapped >> 4 < 3 ? corner >> 4 : (3 - corner >> 4) % 3
			result[index] = mapped & 0xf | twist << 4
		}
		return result
	}

	func conjugateEdges(_ edges: SIMD16<UInt8>, by symmetry: Int) -> SIMD16<UInt8> {
		let inverse = cubies[quotients[symmetry]].edges
		let forward = cubies[symmetry].edges
		var result = SIMD16<UInt8>()
		for index in 0..<12 {
			let edge = edges[Int(forward[index] & 0xf)]
			result[index] = inverse[Int(edge & 0xf)] ^ (edge & 0x10) ^ (forward[index] & 0x10)
		}
		return result
	}

	private static func symmetryCubies() -> [TwoPhaseCube] {
		let halfTurn = TwoPhaseCube(cornerRank: 28783, twist: 0, edgeRank: 259_268_407, flip: 0)
		let quarterTurn = TwoPhaseCube(cornerRank: 15138, twist: 0, edgeRank: 119_765_538, flip: 7)
		var mirror = TwoPhaseCube(cornerRank: 5167, twist: 0, edgeRank: 83_473_207, flip: 0)
		mirror.corners |= 0x30

		func apply(_ symmetry: TwoPhaseCube, to state: inout TwoPhaseCube) {
			state = TwoPhaseCube(
				corners: TwoPhaseCube.multiplyMirroredCorners(state.corners, symmetry.corners),
				edges: TwoPhaseCube.multiplyEdges(state.edges, symmetry.edges)
			)
		}

		var state = TwoPhaseCube.solved
		return (0..<count).map { index in
			let current = state
			apply(quarterTurn, to: &state)
			if index % 4 == 3 {
				apply(mirror, to: &state)
			}
			if index % 8 == 7 {
				apply(halfTurn, to: &state)
			}
			return current
		}
	}
}
