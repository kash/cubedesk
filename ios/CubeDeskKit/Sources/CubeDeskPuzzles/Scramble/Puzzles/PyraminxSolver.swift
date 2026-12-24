// Ported from PyraminxSolver in TNoodle (https://github.com/thewca/tnoodle-lib), GPL-3.0.
struct PyraminxSolver {
	private let tables = PyraminxTables.shared
	private var moves: [Int] = []

	static func canSolve(
		_ state: PyraminxState,
		within length: Int,
		using random: inout some RandomNumberGenerator
	) -> Bool {
		let turns = length - state.tipTwists.count { $0 > 0 }
		return turns >= 0 && (0...turns).contains { solution(for: state, length: $0, using: &random) != nil }
	}

	static func solution(
		for state: PyraminxState,
		length: Int,
		using random: inout some RandomNumberGenerator
	) -> [Int]? {
		var solver = PyraminxSolver()
		let found = solver.search(
			state.edgePermutation,
			state.cornerOrientation * PyraminxState.edgeOrientationCount + state.edgeOrientation,
			remaining: length,
			lastFace: -1,
			using: &random
		)
		return found ? solver.moves.reversed() : nil
	}

	private mutating func search(
		_ permutation: Int,
		_ orientation: Int,
		remaining: Int,
		lastFace: Int,
		using random: inout some RandomNumberGenerator
	) -> Bool {
		if remaining == 0 {
			return permutation == 0 && orientation == 0
		}
		guard
			tables.permutationDistances[permutation] <= remaining,
			tables.orientationDistances[orientation] <= remaining
		else {
			return false
		}

		let offset = random.int(PyraminxTables.moveCount)
		for index in 0..<PyraminxTables.moveCount {
			let move = (index + offset) % PyraminxTables.moveCount
			guard move >> 1 != lastFace else {
				continue
			}
			let found = search(
				tables.permutationMoves[permutation * PyraminxTables.moveCount + move],
				tables.orientationMoves[orientation * PyraminxTables.moveCount + move],
				remaining: remaining - 1,
				lastFace: move >> 1,
				using: &random
			)
			if found {
				moves.append(move)
				return true
			}
		}
		return false
	}
}
