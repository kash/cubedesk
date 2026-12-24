struct PyraminxTables: Sendable {
	static let shared = PyraminxTables()
	static let moveCount = 8

	let permutationMoves: LookupTable<UInt16>
	let orientationMoves: LookupTable<UInt16>
	let permutationDistances: LookupTable<Int8>
	let orientationDistances: LookupTable<Int8>

	private init() {
		let moveCount = Self.moveCount
		let edgeStates = PyraminxState.edgeOrientationCount
		let cornerStates = PyraminxState.cornerOrientationCount
		let permutationMoves = LookupTable<UInt16>(count: PyraminxState.edgePermutationCount * moveCount)
		let orientationMoves = LookupTable<UInt16>(count: edgeStates * cornerStates * moveCount)

		for state in 0..<PyraminxState.edgePermutationCount {
			let edges = Combinatorics.permutation(rank: state, count: 6)
			for move in 0..<moveCount {
				let moved = Self.applyToEdges(move, edges)
				permutationMoves[state * moveCount + move] = Combinatorics.rank(of: moved.map { $0 & 7 })
			}
		}
		for edgeState in 0..<edgeStates {
			let edges = Self.orientedEdges(edgeState)
			for move in 0..<moveCount {
				let nextEdges = Self.applyToEdges(move, edges).prefix(5).reduce(0) { $0 * 2 + $1 >> 3 }
				let weight = [27, 9, 3, 1][move >> 1]
				for cornerState in 0..<cornerStates {
					let twist = cornerState / weight % 3
					let nextTwist = (twist + move % 2 + 1) % 3
					let nextCorners = cornerState + (nextTwist - twist) * weight
					orientationMoves[(cornerState * edgeStates + edgeState) * moveCount + move] =
						nextCorners * edgeStates + nextEdges
				}
			}
		}

		self.permutationMoves = permutationMoves
		self.orientationMoves = orientationMoves
		permutationDistances = DistanceTable.build(
			stateCount: PyraminxState.edgePermutationCount,
			moveCount: moveCount
		) { permutationMoves[$0 * moveCount + $1] }
		orientationDistances = DistanceTable.build(
			stateCount: edgeStates * cornerStates,
			moveCount: moveCount
		) { orientationMoves[$0 * moveCount + $1] }
	}

	private static func orientedEdges(_ orientation: Int) -> [Int] {
		let flips = (0..<5).map { orientation >> (4 - $0) & 1 }
		return (flips + [flips.reduce(0, ^)]).map { $0 << 3 }
	}

	private static func applyToEdges(_ move: Int, _ edges: [Int]) -> [Int] {
		var edges = edges
		let (a, b, c) = [(5, 3, 1), (2, 1, 0), (0, 3, 4), (2, 4, 5)][move >> 1]
		for _ in 0...(move % 2) {
			let last = edges[c]
			edges[c] = edges[b] ^ 8
			edges[b] = edges[a] ^ 8
			edges[a] = last
		}
		return edges
	}
}
