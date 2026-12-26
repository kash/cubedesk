struct TwoPhasePruning: Sendable {
	static let shared = TwoPhasePruning()

	let twistFlip: LookupTable<UInt8>
	let twistSlice: LookupTable<UInt8>
	let flipSlice: LookupTable<UInt8>
	let cornerMiddle: LookupTable<UInt8>
	let edgeCombination: LookupTable<UInt8>

	private init() {
		let symmetry = TwoPhaseSymmetry.shared
		let coordinates = TwoPhaseCoordinates.shared

		twistFlip = SymmetryPruning(
			rawCount: TwoPhaseCoordinates.flipCount,
			moveCount: TwoPhaseMoves.count,
			symmetryShift: 3,
			maximumDepth: 9,
			backwardDepth: 6,
			symmetricMoves: coordinates.twistMoves,
			selfSymmetries: coordinates.twists.selfSymmetries
		).build { raw, move, index in
			let flip = coordinates.flips.classes[raw]
			let conjugateMove = symmetry.evenMoves[move << 3 | flip & 7]
			let next = coordinates.flipMoves[(flip >> 3) * TwoPhaseMoves.count + conjugateMove]
			return coordinates.flips.members[next ^ flip & 7 ^ index]
		} conjugateRaw: { raw, index in
			coordinates.flips.members[coordinates.flips.classes[raw] ^ index]
		}

		twistSlice = Self.slicePruning(moves: coordinates.twistMoves, classes: coordinates.twists)
		flipSlice = Self.slicePruning(moves: coordinates.flipMoves, classes: coordinates.flips)

		cornerMiddle = SymmetryPruning(
			rawCount: TwoPhaseCoordinates.middleCount,
			moveCount: TwoPhaseMoves.phaseTwoCount,
			symmetryShift: 4,
			maximumDepth: 14,
			backwardDepth: 10,
			symmetricMoves: coordinates.cornerMoves,
			selfSymmetries: coordinates.permutations.selfSymmetries
		).build { raw, move, index in
			let next = coordinates.middleMoves[raw * TwoPhaseMoves.phaseTwoCount + move]
			return coordinates.middleConjugates[next << 4 | index]
		} conjugateRaw: { raw, index in
			coordinates.middleConjugates[raw << 4 | TwoPhaseCoordinates.cornerClass(index)]
		}

		edgeCombination = SymmetryPruning(
			rawCount: TwoPhaseCoordinates.combinationCount,
			moveCount: TwoPhaseMoves.phaseTwoCount,
			symmetryShift: 4,
			maximumDepth: 13,
			backwardDepth: 8,
			symmetricMoves: coordinates.edgeMoves,
			selfSymmetries: coordinates.permutations.selfSymmetries
		).build { raw, move, index in
			let next = coordinates.combinationMoves[raw * TwoPhaseMoves.phaseTwoCount + move]
			return coordinates.combinationConjugates[next << 4 | index]
		} conjugateRaw: { raw, index in
			coordinates.combinationConjugates[raw << 4 | index]
		}
	}

	private static func slicePruning(
		moves: LookupTable<UInt16>,
		classes: SymmetryClasses
	) -> LookupTable<UInt8> {
		let coordinates = TwoPhaseCoordinates.shared
		return SymmetryPruning(
			rawCount: TwoPhaseCoordinates.sliceCount,
			moveCount: TwoPhaseMoves.count,
			symmetryShift: 3,
			maximumDepth: 9,
			backwardDepth: 6,
			symmetricMoves: moves,
			selfSymmetries: classes.selfSymmetries
		).build { raw, move, index in
			let next = coordinates.sliceMoves[raw * TwoPhaseMoves.count + move]
			return coordinates.sliceConjugates[next << 3 | index]
		} conjugateRaw: { raw, index in
			coordinates.sliceConjugates[raw << 3 | index]
		}
	}
}
