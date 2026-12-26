struct TwoPhaseCoordinates: Sendable {
	static let shared = TwoPhaseCoordinates()
	static let flipCount = 2048
	static let sliceCount = 495
	static let middleCount = 24
	static let combinationCount = 140

	let flips: SymmetryClasses
	let twists: SymmetryClasses
	let permutations: SymmetryClasses

	let flipMoves: LookupTable<UInt16>
	let twistMoves: LookupTable<UInt16>
	let sliceMoves: LookupTable<UInt16>
	let sliceConjugates: LookupTable<UInt16>

	let edgeMoves: LookupTable<UInt16>
	let cornerMoves: LookupTable<UInt16>
	let middleMoves: LookupTable<UInt8>
	let middleConjugates: LookupTable<UInt8>
	let combinationMoves: LookupTable<UInt8>
	let combinationConjugates: LookupTable<UInt8>
	let cornerCombinations: LookupTable<UInt8>
	let inverseEdgeClasses: LookupTable<UInt16>

	private init() {
		let symmetry = TwoPhaseSymmetry.shared
		let moves = TwoPhaseMoves.cubies
		let phaseTwoMoves = TwoPhaseMoves.phaseTwoOrder.prefix(TwoPhaseMoves.phaseTwoCount).map { moves[$0] }

		let flips = SymmetryClasses(rawCount: Self.flipCount, classCount: 336, symmetryCount: 8) { raw, visit in
			var state = TwoPhaseCube.solved
			state.flip = raw
			for index in 0..<8 {
				visit(index, symmetry.conjugate(state, by: index * 2).flip)
			}
		}
		let twists = SymmetryClasses(rawCount: 2187, classCount: 324, symmetryCount: 8) { raw, visit in
			var state = TwoPhaseCube.solved
			state.twist = raw
			for index in 0..<8 {
				visit(index, symmetry.conjugate(state, by: index * 2).twist)
			}
		}
		let permutations = SymmetryClasses(rawCount: 40320, classCount: 2768, symmetryCount: 16) { raw, visit in
			var state = TwoPhaseCube.solved
			state.setVerticalEdgeRank(raw)
			for index in 0..<16 {
				visit(index, symmetry.conjugate(state, by: index).verticalEdgeRank)
			}
		}
		self.flips = flips
		self.twists = twists
		self.permutations = permutations

		flipMoves = LookupTable(count: flips.count * TwoPhaseMoves.count)
		for index in 0..<flips.count {
			var state = TwoPhaseCube.solved
			state.flip = flips.representatives[index]
			for (move, turn) in moves.enumerated() {
				flipMoves[index * moves.count + move] = flips.classes[state.turned(by: turn).flip]
			}
		}

		twistMoves = LookupTable(count: twists.count * TwoPhaseMoves.count)
		for index in 0..<twists.count {
			var state = TwoPhaseCube.solved
			state.twist = twists.representatives[index]
			for (move, turn) in moves.enumerated() {
				twistMoves[index * moves.count + move] = twists.classes[state.turned(by: turn).twist]
			}
		}

		sliceMoves = LookupTable(count: Self.sliceCount * TwoPhaseMoves.count)
		sliceConjugates = LookupTable(count: Self.sliceCount * 8)
		for slice in 0..<Self.sliceCount {
			var state = TwoPhaseCube.solved
			state.setMiddleSlice(slice)
			for (move, turn) in moves.enumerated() {
				sliceMoves[slice * moves.count + move] = state.turned(by: turn).middleSlice
			}
			for index in 0..<8 {
				let inverse = symmetry.quotients[index * 2]
				sliceConjugates[slice << 3 | index] = symmetry.conjugate(state, by: inverse).middleSlice
			}
		}

		edgeMoves = LookupTable(count: permutations.count * TwoPhaseMoves.phaseTwoCount)
		cornerMoves = LookupTable(count: permutations.count * TwoPhaseMoves.phaseTwoCount)
		cornerCombinations = LookupTable(count: permutations.count)
		inverseEdgeClasses = LookupTable(count: permutations.count)
		for index in 0..<permutations.count {
			let representative = permutations.representatives[index]
			var state = TwoPhaseCube.solved
			state.setVerticalEdgeRank(representative)
			state.setCornerRank(representative)
			for (move, turn) in phaseTwoMoves.enumerated() {
				let turned = state.turned(by: turn)
				edgeMoves[index * phaseTwoMoves.count + move] = permutations.classes[turned.verticalEdgeRank]
				cornerMoves[index * phaseTwoMoves.count + move] =
					Self.cornerClass(permutations.classes[turned.cornerRank])
			}
			let parity = Combinatorics.parity(of: (0..<8).map { Int(state.corners[$0]) })
			cornerCombinations[index] = state.topCornerCombination + parity * 70
			inverseEdgeClasses[index] = permutations.classes[state.inverted().verticalEdgeRank]
		}

		middleMoves = LookupTable(count: Self.middleCount * TwoPhaseMoves.phaseTwoCount)
		middleConjugates = LookupTable(count: Self.middleCount * TwoPhaseSymmetry.count)
		for middle in 0..<Self.middleCount {
			var state = TwoPhaseCube.solved
			state.setMiddleEdgeRank(middle)
			for (move, turn) in phaseTwoMoves.enumerated() {
				middleMoves[middle * phaseTwoMoves.count + move] = state.turned(by: turn).middleEdgeRank
			}
			for index in 0..<TwoPhaseSymmetry.count {
				let conjugate = symmetry.conjugate(state, by: symmetry.quotients[index])
				middleConjugates[middle << 4 | index] = conjugate.middleEdgeRank
			}
		}

		combinationMoves = LookupTable(count: Self.combinationCount * TwoPhaseMoves.phaseTwoCount)
		combinationConjugates = LookupTable(count: Self.combinationCount * TwoPhaseSymmetry.count)
		for combination in 0..<Self.combinationCount {
			let parity = combination / 70
			var state = TwoPhaseCube.solved
			state.setTopCornerCombination(combination % 70)
			for (move, turn) in phaseTwoMoves.enumerated() {
				let nextParity = 0xa5 >> move & 1 ^ parity
				combinationMoves[combination * phaseTwoMoves.count + move] =
					state.turned(by: turn).topCornerCombination + 70 * nextParity
			}
			for index in 0..<TwoPhaseSymmetry.count {
				let conjugate = symmetry.conjugate(state, by: symmetry.quotients[index])
				combinationConjugates[combination << 4 | index] = conjugate.topCornerCombination + 70 * parity
			}
		}
	}

	@inline(__always)
	static func cornerClass(_ edgeClass: Int) -> Int {
		edgeClass ^ (0x00dd_dd00 >> ((edgeClass & 0xf) << 1) & 3)
	}
}
