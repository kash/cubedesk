// Ported from SkewbSolver in TNoodle (https://github.com/thewca/tnoodle-lib), GPL-3.0.
struct SkewbSolver {
	private let tables = SkewbTables.shared
	private var moves: [Int] = []

	static func canSolve(
		_ state: SkewbState,
		within length: Int,
		using random: inout some RandomNumberGenerator
	) -> Bool {
		(0...length).contains { solution(for: state, length: $0, using: &random) != nil }
	}

	static func solution(
		for state: SkewbState,
		length: Int,
		using random: inout some RandomNumberGenerator
	) -> [Int]? {
		var solver = SkewbSolver()
		let found = solver.search(state.permutation, state.twist, remaining: length, lastFace: -1, using: &random)
		return found ? solver.moves.reversed() : nil
	}

	private mutating func search(
		_ permutation: Int,
		_ twist: Int,
		remaining: Int,
		lastFace: Int,
		using random: inout some RandomNumberGenerator
	) -> Bool {
		if remaining == 0 {
			return permutation == 0 && twist == 0
		}
		guard
			tables.permutationDistances[permutation] <= remaining,
			tables.twistDistances[twist] <= remaining
		else {
			return false
		}

		let offset = random.int(SkewbTables.faceCount)
		for index in 0..<SkewbTables.faceCount {
			let face = (index + offset) % SkewbTables.faceCount
			guard face != lastFace else {
				continue
			}
			var nextPermutation = permutation
			var nextTwist = twist
			for power in 0..<2 {
				nextPermutation = tables.permutationMoves[nextPermutation * SkewbTables.faceCount + face]
				nextTwist = tables.twistMoves[nextTwist * SkewbTables.faceCount + face]
				let found = search(
					nextPermutation,
					nextTwist,
					remaining: remaining - 1,
					lastFace: face,
					using: &random
				)
				if found {
					moves.append(face * 2 + power)
					return true
				}
			}
		}
		return false
	}
}
