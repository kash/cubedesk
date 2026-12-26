struct OppositeCenterTables: Sendable {
	static let shared = OppositeCenterTables()
	static let sideCount = 70
	private static let faceCount = 6435
	private static let goals = [0, 18, 28, 46, 54, 56]
	private static let parityMoves = [21, 23]

	let faceMoves: LookupTable<UInt16>
	let sideMoves: LookupTable<UInt8>
	let distances: LookupTable<Int8>

	private init() {
		let turns = WideMoves.shared.centerDestinations
		let moves = WideMoves.phaseTwo
		let faceMoves = LookupTable<UInt16>(count: Self.faceCount * moves.count)
		let sideMoves = LookupTable<UInt8>(count: Self.sideCount * moves.count)

		for state in 0..<Self.faceCount {
			let mask = Subset.mask(rank: state, positions: 15, size: 8)
			for (index, move) in moves.enumerated() {
				faceMoves[state * moves.count + index] = Self.face(of: Subset.permute(mask, using: turns, row: move))
			}
		}
		for state in 0..<Self.sideCount {
			let mask = Subset.mask(rank: state >> 1, positions: 7, size: 4) << 16
			for (index, move) in moves.enumerated() {
				let parity = state & 1 ^ (Self.parityMoves.contains(move) ? 1 : 0)
				sideMoves[state * moves.count + index] =
					Self.side(of: Subset.permute(mask, using: turns, row: move), parity: parity)
			}
		}

		self.faceMoves = faceMoves
		self.sideMoves = sideMoves
		distances = DistanceTable.build(
			stateCount: Self.faceCount * Self.sideCount,
			sources: Self.goals
		) { state, visit in
			let face = state / Self.sideCount * moves.count
			let side = state % Self.sideCount * moves.count
			for move in 0..<moves.count {
				visit(faceMoves[face + move] * Self.sideCount + sideMoves[side + move])
			}
		}
	}

	static func face(of mask: Int) -> Int {
		Subset.rank(Subset.normalized(mask & 0xffff, positions: 16), size: 8)
	}

	static func side(of mask: Int, parity: Int) -> Int {
		Subset.rank(Subset.normalized(mask >> 16, positions: 8), size: 4) * 2 + parity
	}
}
