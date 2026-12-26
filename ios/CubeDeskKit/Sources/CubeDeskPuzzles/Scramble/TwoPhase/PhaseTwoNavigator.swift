struct PhaseTwoNavigator {
	private let symmetry = TwoPhaseSymmetry.shared
	private let permutations = TwoPhaseCoordinates.shared.permutations
	private let edgeMoves = TwoPhaseCoordinates.shared.edgeMoves
	private let cornerMoves = TwoPhaseCoordinates.shared.cornerMoves
	private let middleMoves = TwoPhaseCoordinates.shared.middleMoves
	private let middleConjugates = TwoPhaseCoordinates.shared.middleConjugates
	private let combinationConjugates = TwoPhaseCoordinates.shared.combinationConjugates
	private let cornerCombinations = TwoPhaseCoordinates.shared.cornerCombinations
	private let inverseEdgeClasses = TwoPhaseCoordinates.shared.inverseEdgeClasses
	private let cornerMiddle = TwoPhasePruning.shared.cornerMiddle
	private let edgeCombination = TwoPhasePruning.shared.edgeCombination

	func node(for state: TwoPhaseCube) -> PhaseTwoNode {
		let corner = TwoPhaseCoordinates.cornerClass(permutations.classes[state.cornerRank])
		let edge = permutations.classes[state.verticalEdgeRank]
		return PhaseTwoNode(
			edge: edge >> 4,
			edgeSymmetry: edge & 0xf,
			corner: corner >> 4,
			cornerSymmetry: corner & 0xf,
			middle: state.middleEdgeRank
		)
	}

	func distance(of node: PhaseTwoNode) -> Int {
		max(cornerDistance(node), edgeDistance(node))
	}

	@inline(__always)
	func turn(_ node: PhaseTwoNode, by move: Int, within limit: Int) -> PhaseTwoNode? {
		var next = node
		next.middle = middleMoves[node.middle * TwoPhaseMoves.phaseTwoCount + move]
		let cornerMove = symmetry.phaseTwoMoves[node.cornerSymmetry * TwoPhaseMoves.count + move]
		let corner = cornerMoves[node.corner * TwoPhaseMoves.phaseTwoCount + cornerMove]
		next.cornerSymmetry = symmetry.products[(corner & 0xf) << 4 | node.cornerSymmetry]
		next.corner = corner >> 4
		if cornerDistance(next) >= limit {
			return nil
		}

		let edgeMove = symmetry.phaseTwoMoves[node.edgeSymmetry * TwoPhaseMoves.count + move]
		let edge = edgeMoves[node.edge * TwoPhaseMoves.phaseTwoCount + edgeMove]
		next.edgeSymmetry = symmetry.products[(edge & 0xf) << 4 | node.edgeSymmetry]
		next.edge = edge >> 4
		if edgeDistance(next) >= limit || inverseEdgeDistance(next) >= limit {
			return nil
		}
		return next
	}

	@inline(__always)
	private func cornerDistance(_ node: PhaseTwoNode) -> Int {
		let middle = middleConjugates[node.middle << 4 | node.cornerSymmetry]
		return cornerMiddle[node.corner * TwoPhaseCoordinates.middleCount + middle]
	}

	@inline(__always)
	private func edgeDistance(_ node: PhaseTwoNode) -> Int {
		edgeDistance(node.edge, node.edgeSymmetry, node.corner, node.cornerSymmetry)
	}

	@inline(__always)
	private func inverseEdgeDistance(_ node: PhaseTwoNode) -> Int {
		let edge = inverseEdgeClasses[node.edge]
		let corner = TwoPhaseCoordinates.cornerClass(inverseEdgeClasses[node.corner])
		return edgeDistance(
			edge >> 4,
			symmetry.products[(edge & 0xf) << 4 | node.edgeSymmetry],
			corner >> 4,
			symmetry.products[(corner & 0xf) << 4 | node.cornerSymmetry]
		)
	}

	@inline(__always)
	private func edgeDistance(_ edge: Int, _ edgeSymmetry: Int, _ corner: Int, _ cornerSymmetry: Int) -> Int {
		let relative = symmetry.quotients[edgeSymmetry << 4 | cornerSymmetry]
		let combination = combinationConjugates[cornerCombinations[corner] << 4 | relative]
		return edgeCombination[edge * TwoPhaseCoordinates.combinationCount + combination]
	}
}
