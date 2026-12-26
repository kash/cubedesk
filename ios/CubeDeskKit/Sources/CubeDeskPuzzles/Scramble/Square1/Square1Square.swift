struct Square1Square {
	var edges: Int
	var corners: Int
	var topStartsWithCorner: Bool
	var bottomStartsWithCorner: Bool
	var middle: Int

	init(_ state: Square1State) {
		topStartsWithCorner = state.piece(at: 0) == state.piece(at: 1)
		bottomStartsWithCorner = state.piece(at: 12) == state.piece(at: 13)
		middle = state.isMiddleFlipped ? 1 : 0
		corners = Self.rank(of: state, topStart: 1, bottomStart: 13)
		edges = Self.rank(
			of: state,
			topStart: topStartsWithCorner ? 2 : 0,
			bottomStart: bottomStartsWithCorner ? 14 : 12
		)
	}

	private static func rank(of state: Square1State, topStart: Int, bottomStart: Int) -> Int {
		var rank = 0
		var seen = 0
		for index in 0..<8 {
			let position = index < 4 ? topStart + index * 3 : bottomStart + (index - 4) * 3
			let piece = state.piece(at: position) >> 1
			rank = rank * (8 - index) + piece - (seen & ((1 << piece) - 1)).nonzeroBitCount
			seen |= 1 << piece
		}
		return rank
	}

	var alignmentKey: Int {
		let alignment = Square1SquareTables.alignment(
			topStartsWithCorner: topStartsWithCorner,
			bottomStartsWithCorner: bottomStartsWithCorner
		)
		return alignment << 1 | middle
	}
}
