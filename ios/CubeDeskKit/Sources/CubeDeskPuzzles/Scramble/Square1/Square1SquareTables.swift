struct Square1SquareTables: Sendable {
	static let shared = Square1SquareTables()
	private static let permutationCount = 40320

	let topMoves: LookupTable<UInt16>
	let bottomMoves: LookupTable<UInt16>
	let twistMoves: LookupTable<UInt16>
	let edgeDistances: LookupTable<Int8>
	let cornerDistances: LookupTable<Int8>

	private init() {
		let topMoves = Self.moves([1, 2, 3, 0, 4, 5, 6, 7])
		let bottomMoves = Self.moves([0, 1, 2, 3, 5, 6, 7, 4])
		let twistMoves = Self.moves([0, 1, 4, 5, 2, 3, 6, 7])
		self.topMoves = topMoves
		self.bottomMoves = bottomMoves
		self.twistMoves = twistMoves

		func distances(advancesOnCorner: Bool) -> LookupTable<Int8> {
			let goal = Self.alignment(topStartsWithCorner: false, bottomStartsWithCorner: true)
			return DistanceTable.build(stateCount: Self.permutationCount * 8, sources: [goal << 1]) { state, visit in
				let permutation = state >> 3
				let alignment = state >> 1 & 3
				let middle = state & 1
				if alignment == 0 || alignment == 3 {
					visit(twistMoves[permutation] << 3 | alignment << 1 | (1 - middle))
				}
				for (moves, side) in [(topMoves, 2), (bottomMoves, 1)] {
					var next = permutation
					var nextAlignment = alignment
					for _ in 0..<7 {
						nextAlignment ^= side
						if (nextAlignment & side != 0) == advancesOnCorner {
							next = moves[next]
						}
						visit(next << 3 | nextAlignment << 1 | middle)
					}
				}
			}
		}
		edgeDistances = distances(advancesOnCorner: true)
		cornerDistances = distances(advancesOnCorner: false)
	}

	static func alignment(topStartsWithCorner: Bool, bottomStartsWithCorner: Bool) -> Int {
		(topStartsWithCorner ? 2 : 0) | (bottomStartsWithCorner ? 1 : 0)
	}

	private static func moves(_ sources: [Int]) -> LookupTable<UInt16> {
		let table = LookupTable<UInt16>(count: permutationCount)
		for state in 0..<permutationCount {
			let pieces = Combinatorics.permutation(rank: state, count: 8)
			table[state] = Combinatorics.rank(of: sources.map { pieces[$0] })
		}
		return table
	}
}
