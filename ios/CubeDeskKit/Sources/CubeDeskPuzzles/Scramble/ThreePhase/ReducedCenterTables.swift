struct ReducedCenterTables: Sendable {
	static let shared = ReducedCenterTables()
	private static let stateCount = 29400
	private static let firstWideMove = 14
	private static let sideRanks = [0, 9, 14, 23, 27, 28, 41, 42, 46, 55, 60, 69]

	let moves: LookupTable<UInt16>
	let distances: LookupTable<Int8>

	private init() {
		let turns = WideMoves.shared.centerDestinations
		let phaseMoves = WideMoves.phaseThree
		let moves = LookupTable<UInt16>(count: Self.stateCount * phaseMoves.count)
		for state in 0..<Self.stateCount {
			let mask = Self.mask(of: state)
			for (index, move) in phaseMoves.enumerated() {
				let parity = state & 1 ^ (index >= Self.firstWideMove ? 1 : 0)
				moves[state * phaseMoves.count + index] =
					Self.state(of: Subset.permute(mask, using: turns, row: move), parity: parity)
			}
		}
		self.moves = moves
		distances = DistanceTable.build(stateCount: Self.stateCount, moveCount: phaseMoves.count) {
			moves[$0 * phaseMoves.count + $1]
		}
	}

	static func state(of mask: Int, parity: Int) -> Int {
		let vertical = mask & 0xff
		let front = mask >> 8 & 0xff
		let side = mask >> 16 & 0xff
		let isSideInverted = (vertical ^ front) >> 7 == 1
		let sideRank = Subset.rank(isSideInverted ? ~side & 0xff : side, size: 4)

		var state = Subset.rank(Subset.normalized(vertical, positions: 8), size: 4)
		state = state * 35 + Subset.rank(Subset.normalized(front, positions: 8), size: 4)
		state = state * 12 + (sideRanks.firstIndex(of: sideRank) ?? 0)
		return state * 2 + parity
	}

	private static func mask(of state: Int) -> Int {
		let side = sideRanks[state / 2 % 12]
		let front = state / 24 % 35
		let vertical = state / 24 / 35
		return Subset.mask(rank: vertical, positions: 7, size: 4)
			| Subset.mask(rank: front, positions: 7, size: 4) << 8
			| Subset.mask(rank: side, positions: 8, size: 4) << 16
	}
}
