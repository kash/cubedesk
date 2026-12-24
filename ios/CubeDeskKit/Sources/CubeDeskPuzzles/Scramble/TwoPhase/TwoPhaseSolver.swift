// Ported from min2phase.js by Shuang Chen (cs0x7f) (https://github.com/cs0x7f/min2phase.js), MIT or GPL-3.0.
struct TwoPhaseSolver {
	struct Options {
		var maximumLength = 21
		var minimumProbes = 500
		var isInverted = false
		var blockedAxis: Int?
	}

	private enum Outcome {
		case finished
		case exhausted
		case tooFar
	}

	private static let phaseTwoMoveMask = 0x36fb7
	private static let maximumPreMoves = 20
	private static let shortestPhaseOneWithPreMoves = 7
	private static let maximumPhaseTwoLength = 13
	private static let noPhaseTwoMove = 10

	private let phaseOne = PhaseOneNavigator()
	private let phaseTwo = PhaseTwoNavigator()
	private let turns = TwoPhaseMoves.cubies
	private let phaseTwoOrder = TwoPhaseMoves.phaseTwoOrder
	private let blockedPhaseTwoMoves = TwoPhaseMoves.blockedAfterPhaseTwoMove
	private let options: Options

	private var orientation = TwoPhaseOrientation(index: 0, blockedAxis: nil)
	private var totalLength = 0
	private var phaseOneLength = 0
	private var allowsShorterPhaseOne = false
	private var bestLength: Int
	private var best: [Int]?
	private var probes = 0
	private var moves = [Int](repeating: 0, count: 40)
	private var preMoves: [Int] = []
	private var states = [TwoPhaseCube](repeating: .solved, count: 40)
	private var validStates = 0

	static func solution(for state: TwoPhaseCube, options: Options = Options()) -> [Int]? {
		var solver = TwoPhaseSolver(options: options)
		solver.solve(state)
		return solver.best
	}

	private init(options: Options) {
		self.options = options
		bestLength = options.maximumLength + 1
	}

	private mutating func solve(_ state: TwoPhaseCube) {
		let starts = TwoPhaseOrientation.states(for: state)
		while totalLength < bestLength {
			for (index, start) in starts.enumerated() {
				orientation = TwoPhaseOrientation(index: index, blockedAxis: options.blockedAxis)
				if searchPreMoves(start) == .finished {
					return
				}
			}
			totalLength += 1
		}
	}

	private mutating func searchPreMoves(_ state: TwoPhaseCube) -> Outcome {
		if preMoves.count == 1 && orientation.blocksLast(preMoves[0]) {
			return .exhausted
		}
		if preMoves.last.map({ Self.phaseTwoMoveMask >> $0 & 1 == 0 }) ?? true {
			phaseOneLength = totalLength - preMoves.count
			allowsShorterPhaseOne = phaseOneLength == Self.shortestPhaseOneWithPreMoves && !preMoves.isEmpty
			states[0] = state
			validStates = 0
			let node = phaseOne.node(for: state)
			if
				node.distance <= phaseOneLength,
				searchPhaseOne(node, remaining: phaseOneLength, lastFace: nil) == .finished
			{
				return .finished
			}
		}

		let spareLength = totalLength - preMoves.count - Self.shortestPhaseOneWithPreMoves
		if preMoves.count == Self.maximumPreMoves || spareLength <= 0 {
			return .exhausted
		}
		let isLast = preMoves.count == Self.maximumPreMoves - 1 || spareLength == 1
		let lastAxis = preMoves.last.map { $0 / 3 % 3 }
		for move in 0..<TwoPhaseMoves.count where move / 3 % 3 != lastAxis {
			if isLast && Self.phaseTwoMoveMask >> move & 1 == 1 {
				continue
			}
			preMoves.append(move)
			let outcome = searchPreMoves(turns[move].turned(by: state))
			preMoves.removeLast()
			if outcome == .finished {
				return .finished
			}
		}
		return .exhausted
	}

	private mutating func searchPhaseOne(_ node: PhaseOneNode, remaining: Int, lastFace: Int?) -> Outcome {
		let position = phaseOneLength - remaining
		if position == 1, let lastFace, orientation.blocksFirst(lastFace * 3) {
			return .exhausted
		}
		if node.distance == 0 && remaining < 5 {
			guard allowsShorterPhaseOne || remaining == 0 else {
				return .exhausted
			}
			phaseOneLength -= remaining
			let outcome = startPhaseTwo()
			phaseOneLength += remaining
			return outcome
		}

		for face in 0..<6 {
			if let lastFace, face == lastFace || face == lastFace - 3 {
				continue
			}
			for move in (face * 3)..<(face * 3 + 3) {
				var next = phaseOne.turn(node, by: move)
				if next.distance > remaining {
					break
				} else if next.distance == remaining {
					continue
				}
				let mirroredDistance = phaseOne.turnMirrored(node, by: move, into: &next)
				if mirroredDistance > remaining {
					break
				} else if mirroredDistance == remaining {
					continue
				}

				moves[position] = move
				validStates = min(validStates, position)
				let outcome = searchPhaseOne(next, remaining: remaining - 1, lastFace: face)
				if outcome == .finished {
					return .finished
				} else if outcome == .tooFar {
					break
				}
			}
		}
		return .exhausted
	}

	private mutating func startPhaseTwo() -> Outcome {
		if best != nil && probes >= options.minimumProbes {
			return .finished
		}
		probes += 1

		for index in validStates..<max(validStates, phaseOneLength) {
			states[index + 1] = states[index].turned(by: turns[moves[index]])
		}
		validStates = phaseOneLength

		let state = states[phaseOneLength]
		let outcome = searchPhaseTwo(from: state)
		guard outcome == .exhausted, let lastPreMove = preMoves.last else {
			return outcome
		}

		preMoves[preMoves.count - 1] = lastPreMove + 2 - lastPreMove % 3 * 2
		let halfTurned = turns[lastPreMove / 3 * 3 + 1].turned(by: state)
		let secondOutcome = searchPhaseTwo(from: halfTurned)
		preMoves[preMoves.count - 1] = lastPreMove
		return secondOutcome
	}

	private mutating func searchPhaseTwo(from state: TwoPhaseCube) -> Outcome {
		let node = phaseTwo.node(for: state)
		let distance = phaseTwo.distance(of: node)
		let limit = min(Self.maximumPhaseTwoLength, bestLength - totalLength)
		if distance >= limit {
			return distance > limit ? .tooFar : .exhausted
		}

		var length = limit - 1
		var isImproved = false
		while length >= distance {
			guard let spare = searchPhaseTwo(node, remaining: length, position: phaseOneLength, lastMove: Self.noPhaseTwoMove) else {
				break
			}
			length -= spare
			recordSolution(length: phaseOneLength + length)
			isImproved = true
			length -= 1
		}
		return isImproved && probes >= options.minimumProbes ? .finished : .exhausted
	}

	private mutating func searchPhaseTwo(_ node: PhaseTwoNode, remaining: Int, position: Int, lastMove: Int) -> Int? {
		if phaseOneLength == 0 && position == 1 && orientation.blocksFirst(phaseTwoOrder[lastMove]) {
			return nil
		}
		if node.isSolved && (!preMoves.isEmpty || !orientation.blocksLast(phaseTwoOrder[lastMove])) {
			return remaining
		}

		let blocked = blockedPhaseTwoMoves[lastMove]
		for move in 0..<TwoPhaseMoves.phaseTwoCount where blocked >> move & 1 == 0 {
			guard
				let next = phaseTwo.turn(node, by: move, within: remaining),
				let spare = searchPhaseTwo(next, remaining: remaining - 1, position: position + 1, lastMove: move)
			else {
				continue
			}
			moves[position] = phaseTwoOrder[move]
			return spare
		}
		return nil
	}

	private mutating func recordSolution(length: Int) {
		var solution = MoveSequence()
		for move in moves[0..<length] {
			solution.append(move)
		}
		for move in preMoves.reversed() {
			solution.append(move)
		}
		bestLength = solution.moves.count
		best = orientation.translate(solution.moves, isInverted: options.isInverted)
	}
}
