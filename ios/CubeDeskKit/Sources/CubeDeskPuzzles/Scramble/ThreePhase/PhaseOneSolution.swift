struct PhaseOneSolution {
	var value: Int
	var length: Int
	var moves: SIMD16<UInt8>
	var alignment: Alignment

	enum Alignment {
		case upDown
		case frontBack
		case rightLeft

		var turns: [Int] {
			switch self {
			case .upDown: [24, 35]
			case .frontBack: [18, 29]
			case .rightLeft: []
			}
		}

		var rotation: Int {
			switch self {
			case .upDown: 19
			case .frontBack: 34
			case .rightLeft: 0
			}
		}

		init(rotation: Int) {
			let rotations = WideRotations.shared
			let mask = Subset.permute(
				AxisCenterTables.solvedMask,
				using: rotations.destinations,
				row: rotations.inverses[rotation]
			)
			self = mask & 1 == 1 ? .upDown : mask >> 8 & 1 == 1 ? .frontBack : .rightLeft
		}
	}

	var allMoves: [Int] {
		(0..<length).map { Int(moves[$0]) } + alignment.turns
	}

	func applied(to cube: WideCube) -> WideCube {
		allMoves.reduce(into: cube) { $0.apply($1) }
	}
}
