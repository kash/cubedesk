// Ported from the three-phase 4x4x4 solver by Shuang Chen (cs0x7f) in csTimer (https://github.com/cs0x7f/cstimer), GPL-3.0.
import Dispatch

struct ThreePhaseSolver {
	private static let phaseOneSolutionLimit = 10000
	private static let phaseTwoSolutionLimit = 100
	private static let phaseTwoLength = 9
	private static let phaseThreeLength = 13
	private static let maximumLength = 60

	private let turns = WideMoves.shared
	private let rotations = WideRotations.shared
	private let axisCenters = AxisCenterTables.shared
	private let oppositeCenters = OppositeCenterTables.shared
	private let reducedCenters = ReducedCenterTables.shared
	private let edgeTransforms = EdgePairTransforms.shared
	private let edgeCoordinates = EdgePairCoordinates.shared
	private let edgePruning = EdgePairPruning.shared

	private let cube: WideCube
	private var phaseOneMoves = SIMD16<UInt8>()
	private var phaseOneCount = 0
	private var queue = PhaseOneQueue()

	private var phaseTwoStart: (solution: PhaseOneSolution, cube: WideCube)
	private var phaseTwoMoves = [Int](repeating: 0, count: 20)
	private var phaseTwoSolutions: [PhaseTwoSolution] = []

	private var phaseThreeMoves: [Int] = []

	private static let isPrepared: Bool = {
		DispatchQueue.concurrentPerform(iterations: 4) { index in
			switch index {
			case 0: _ = EdgePairPruning.shared
			case 1: _ = OppositeCenterTables.shared
			case 2: _ = AxisCenterTables.shared
			default: _ = ReducedCenterTables.shared
			}
		}
		return true
	}()

	static func prepareTables() {
		_ = isPrepared
	}

	static func scramble(to cube: WideCube) -> String? {
		prepareTables()
		var solver = ThreePhaseSolver(cube: cube)
		return solver.solve()
	}

	private init(cube: WideCube) {
		self.cube = cube
		phaseTwoStart = (
			PhaseOneSolution(value: 0, length: 0, moves: SIMD16(), alignment: .rightLeft),
			cube
		)
	}

	private mutating func solve() -> String? {
		solvePhaseOne()
		solvePhaseTwo()
		guard let paired = solvePhaseThree() else {
			return nil
		}

		var cube = paired.cube
		let phaseThree = phaseThreeMoves.reversed().map { WideMoves.phaseThree[$0] }
		for move in phaseThree {
			cube.apply(move)
		}
		guard let reduced = cube.reduced, let finish = TwoPhaseSolver.solution(for: reduced) else {
			return nil
		}
		for move in finish {
			cube.apply(move)
		}
		return WideMoveString.inverted(
			solution: paired.moves + phaseThree + finish,
			start: paired.start,
			solvedRotation: cube.solvedRotation
		)
	}

	private mutating func solvePhaseOne() {
		let starts = [2, 0, 1].map { axisCenters.state(of: cube.axisMask($0)) }
		for length in 0..<Self.maximumLength {
			for start in starts where axisCenters.distances[start.center] <= length {
				if searchPhaseOne(start.center, start.rotation, remaining: length, lastFace: -1, depth: 0) {
					return
				}
			}
		}
	}

	private mutating func searchPhaseOne(
		_ center: Int,
		_ rotation: Int,
		remaining: Int,
		lastFace: Int,
		depth: Int
	) -> Bool {
		if center == 0 {
			return remaining == 0 && recordPhaseOne(length: depth, rotation: rotation)
		}
		for face in 0..<9 where !WideMoves.isRedundant(face: face, after: lastFace) {
			for move in (face * 3)..<(face * 3 + 3) {
				let turned = rotations.move(move, rotatedBy: rotation)
				let next = axisCenters.moves[center * WideMoves.count + turned]
				let distance = axisCenters.distances[next >> 6]
				if distance > remaining {
					break
				} else if distance == remaining {
					continue
				}
				phaseOneMoves[depth] = UInt8(move)
				let nextRotation = rotations.product(rotation, next & 0x3f)
				if searchPhaseOne(next >> 6, nextRotation, remaining: remaining - 1, lastFace: face, depth: depth + 1) {
					return true
				}
			}
		}
		return false
	}

	private mutating func recordPhaseOne(length: Int, rotation: Int) -> Bool {
		let alignment = PhaseOneSolution.Alignment(rotation: rotation)
		var turned = cube
		for index in 0..<length {
			turned.applyToCentersAndEdges(Int(phaseOneMoves[index]))
		}
		for move in alignment.turns {
			turned.applyToCentersAndEdges(move)
		}
		let (face, side) = Self.oppositeCenterState(of: turned)
		let distance = oppositeCenters.distances[face * OppositeCenterTables.sideCount + side]
		queue.insert(PhaseOneSolution(
			value: distance + length,
			length: length,
			moves: phaseOneMoves,
			alignment: alignment
		))
		phaseOneCount += 1
		return phaseOneCount == Self.phaseOneSolutionLimit
	}

	private static func oppositeCenterState(of cube: WideCube) -> (face: Int, side: Int) {
		let mask = cube.oppositeMask
		return (
			OppositeCenterTables.face(of: mask),
			OppositeCenterTables.side(of: mask, parity: cube.hasOddEdges ? 1 : 0)
		)
	}

	private mutating func solvePhaseTwo() {
		let starts = queue.sorted
		guard let shortest = starts.first else {
			return
		}
		for lengthLimit in Self.phaseTwoLength..<Self.maximumLength {
			for total in shortest.value..<Self.maximumLength {
				for start in starts.prefix(while: { $0.value <= total }) where total - start.length <= lengthLimit {
					phaseTwoStart = (start, start.applied(to: cube))
					let (face, side) = Self.oppositeCenterState(of: phaseTwoStart.cube)
					if searchPhaseTwo(face, side, remaining: total - start.length, lastFace: -1, depth: 0) {
						return
					}
				}
			}
		}
	}

	private mutating func searchPhaseTwo(
		_ face: Int,
		_ side: Int,
		remaining: Int,
		lastFace: Int,
		depth: Int
	) -> Bool {
		if face == 0 && remaining < 5 && oppositeCenters.distances[side] == 0 {
			return remaining == 0 && recordPhaseTwo(length: depth)
		}
		for group in turns.phaseTwoGroups where !WideMoves.isRedundant(face: group.face, after: lastFace) {
			for move in group.moves {
				let nextFace = oppositeCenters.faceMoves[face * WideMoves.phaseTwo.count + move]
				let nextSide = oppositeCenters.sideMoves[side * WideMoves.phaseTwo.count + move]
				let distance = oppositeCenters.distances[nextFace * OppositeCenterTables.sideCount + nextSide]
				if distance > remaining {
					break
				} else if distance == remaining {
					continue
				}
				phaseTwoMoves[depth] = WideMoves.phaseTwo[move]
				if searchPhaseTwo(nextFace, nextSide, remaining: remaining - 1, lastFace: group.face, depth: depth + 1) {
					return true
				}
			}
		}
		return false
	}

	private mutating func recordPhaseTwo(length: Int) -> Bool {
		guard canPairEdges(length: length) else {
			return false
		}
		let moves = phaseTwoMoves.prefix(length)
		let cube = moves.reduce(into: phaseTwoStart.cube) { $0.apply($1) }
		let state = pairingState(of: cube)
		let start = phaseTwoStart.solution
		phaseTwoSolutions.append(PhaseTwoSolution(
			value: start.length + length + max(state.edgeDistance, reducedCenters.distances[state.centers]),
			length: length,
			cube: cube,
			moves: start.allMoves + moves,
			start: start
		))
		return phaseTwoSolutions.count == Self.phaseTwoSolutionLimit
	}

	private func canPairEdges(length: Int) -> Bool {
		var positions = SIMD32<UInt8>()
		for position in 0..<24 {
			positions[Int(phaseTwoStart.cube.edges[position])] = UInt8(position)
		}
		var swapped = 0
		for edge in 0..<12 {
			var first = Int(positions[edge])
			var second = Int(positions[edge + 12])
			for index in 0..<length {
				let row = phaseTwoMoves[index] * 24
				first = turns.edgeDestinations[row + first]
				second = turns.edgeDestinations[row + second]
			}
			if (first < 12) == (second < 12) {
				return false
			}
			swapped += first >= 12 ? 1 : 0
		}
		return swapped % 2 == 0
	}

	private func pairingState(of cube: WideCube) -> (edges: [UInt8], centers: Int, edgeDistance: Int) {
		let (edges, isOdd) = cube.edgePairs
		let state = edgeCoordinates.state(of: edges, after: EdgePairTransforms.identityMove).state
		return (edges, cube.reducedCenterState(hasOddEdgePairs: isOdd), edgePruning.distance(of: state))
	}

	private mutating func solvePhaseThree() -> PhaseTwoSolution? {
		let starts = phaseTwoSolutions.enumerated()
			.sorted { ($0.element.value, $0.offset) < ($1.element.value, $1.offset) }
			.map { (solution: $0.element, state: pairingState(of: $0.element.cube)) }
		guard let shortest = starts.first else {
			return nil
		}
		for lengthLimit in Self.phaseThreeLength..<Self.maximumLength {
			for total in shortest.solution.value..<Self.maximumLength {
				for (start, state) in starts.prefix(while: { $0.solution.value <= total }) {
					let remaining = total - start.start.length - start.length
					guard remaining <= lengthLimit && state.edgeDistance <= remaining else {
						continue
					}
					if searchPhaseThree(
						state.edges,
						centers: state.centers,
						edgeDistance: state.edgeDistance,
						remaining: remaining,
						lastFace: -1
					) {
						return start
					}
				}
			}
		}
		return nil
	}

	private mutating func searchPhaseThree(
		_ edges: UnsafePointer<UInt8>,
		centers: Int,
		edgeDistance: Int,
		remaining: Int,
		lastFace: Int
	) -> Bool {
		if remaining == 0 {
			return true
		}
		for group in turns.phaseThreeGroups where !WideMoves.isRedundant(face: group.face, after: lastFace) {
			for move in group.moves {
				let nextCenters = reducedCenters.moves[centers * WideMoves.phaseThree.count + move]
				let centerDistance = reducedCenters.distances[nextCenters]
				if centerDistance > remaining {
					break
				} else if centerDistance == remaining {
					continue
				}

				let nextState = edgeCoordinates.state(of: edges, after: move).state
				let nextDistance = edgePruning.distance(of: nextState, near: edgeDistance)
				if nextDistance > remaining {
					break
				} else if nextDistance == remaining {
					continue
				}

				let isSolved = withUnsafeTemporaryAllocation(of: UInt8.self, capacity: 12) { buffer in
					guard let next = buffer.baseAddress else {
						return false
					}
					edgeTransforms.apply(move << 3, to: edges, into: next)
					return searchPhaseThree(
						next,
						centers: nextCenters,
						edgeDistance: nextDistance,
						remaining: remaining - 1,
						lastFace: group.face
					)
				}
				if isSolved {
					phaseThreeMoves.append(move)
					return true
				}
			}
		}
		return false
	}
}
