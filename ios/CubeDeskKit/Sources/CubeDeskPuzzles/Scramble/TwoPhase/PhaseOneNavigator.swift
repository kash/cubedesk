struct PhaseOneNavigator {
	private let symmetry = TwoPhaseSymmetry.shared
	private let flips = TwoPhaseCoordinates.shared.flips
	private let twists = TwoPhaseCoordinates.shared.twists
	private let flipMoves = TwoPhaseCoordinates.shared.flipMoves
	private let twistMoves = TwoPhaseCoordinates.shared.twistMoves
	private let sliceMoves = TwoPhaseCoordinates.shared.sliceMoves
	private let sliceConjugates = TwoPhaseCoordinates.shared.sliceConjugates
	private let twistFlip = TwoPhasePruning.shared.twistFlip
	private let twistSlice = TwoPhasePruning.shared.twistSlice
	private let flipSlice = TwoPhasePruning.shared.flipSlice

	func node(for state: TwoPhaseCube) -> PhaseOneNode {
		let mirrored = symmetry.conjugate(state, by: 1)
		var node = PhaseOneNode()
		node.twist = twists.classes[state.twist]
		node.flip = flips.classes[state.flip]
		node.slice = state.middleSlice
		node.mirroredTwist = twists.classes[mirrored.twist]
		node.mirroredFlip = flips.classes[mirrored.flip]
		node.distance = max(
			distance(twist: node.twist, flip: node.flip, slice: node.slice),
			distance(twist: node.mirroredTwist, flip: node.mirroredFlip)
		)
		return node
	}

	@inline(__always)
	func turn(_ node: PhaseOneNode, by move: Int) -> PhaseOneNode {
		var next = PhaseOneNode()
		next.slice = sliceMoves[node.slice * TwoPhaseMoves.count + move]
		next.flip = turnFlip(node.flip, by: move)
		next.twist = turnTwist(node.twist, by: move)
		next.distance = distance(twist: next.twist, flip: next.flip, slice: next.slice)
		return next
	}

	@inline(__always)
	func turnMirrored(_ node: PhaseOneNode, by move: Int, into next: inout PhaseOneNode) -> Int {
		let mirroredMove = symmetry.moves[3 * TwoPhaseMoves.count + move]
		next.mirroredFlip = turnFlip(node.mirroredFlip, by: mirroredMove)
		next.mirroredTwist = turnTwist(node.mirroredTwist, by: mirroredMove)
		return distance(twist: next.mirroredTwist, flip: next.mirroredFlip)
	}

	@inline(__always)
	private func turnFlip(_ flip: Int, by move: Int) -> Int {
		let conjugateMove = symmetry.evenMoves[move << 3 | flip & 7]
		return flipMoves[(flip >> 3) * TwoPhaseMoves.count + conjugateMove] ^ flip & 7
	}

	@inline(__always)
	private func turnTwist(_ twist: Int, by move: Int) -> Int {
		let conjugateMove = symmetry.evenMoves[move << 3 | twist & 7]
		return twistMoves[(twist >> 3) * TwoPhaseMoves.count + conjugateMove] ^ twist & 7
	}

	@inline(__always)
	private func distance(twist: Int, flip: Int, slice: Int) -> Int {
		let bySlice = max(
			twistSlice[(twist >> 3) * TwoPhaseCoordinates.sliceCount + sliceConjugates[slice << 3 | twist & 7]],
			flipSlice[(flip >> 3) * TwoPhaseCoordinates.sliceCount + sliceConjugates[slice << 3 | flip & 7]]
		)
		return max(bySlice, distance(twist: twist, flip: flip))
	}

	@inline(__always)
	private func distance(twist: Int, flip: Int) -> Int {
		twistFlip[(twist >> 3) * TwoPhaseCoordinates.flipCount + flips.members[flip ^ twist & 7]]
	}
}
