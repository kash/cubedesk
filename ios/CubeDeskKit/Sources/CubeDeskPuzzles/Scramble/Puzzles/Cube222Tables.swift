struct Cube222Tables: Sendable {
	static let shared = Cube222Tables()
	static let moveCount = 9

	let permutationMoves: LookupTable<UInt16>
	let orientationMoves: LookupTable<UInt16>
	let permutationDistances: LookupTable<Int8>
	let orientationDistances: LookupTable<Int8>

	private init() {
		let moveCount = Self.moveCount
		let permutationMoves = LookupTable<UInt16>(count: Cube222State.permutationCount * moveCount)
		let orientationMoves = LookupTable<UInt16>(count: Cube222State.orientationCount * moveCount)

		for state in 0..<Cube222State.permutationCount {
			let cubies = Combinatorics.permutation(rank: state, count: 7)
			for move in 0..<moveCount {
				let moved = Self.apply(move, to: cubies)
				permutationMoves[state * moveCount + move] = Combinatorics.rank(of: moved.map { $0 & 7 })
			}
		}
		for state in 0..<Cube222State.orientationCount {
			let cubies = Self.orientedCubies(state)
			for move in 0..<moveCount {
				let moved = Self.apply(move, to: cubies)
				orientationMoves[state * moveCount + move] = moved.prefix(6).reduce(0) { $0 * 3 + $1 >> 3 }
			}
		}

		self.permutationMoves = permutationMoves
		self.orientationMoves = orientationMoves
		permutationDistances = DistanceTable.build(
			stateCount: Cube222State.permutationCount,
			moveCount: moveCount
		) { permutationMoves[$0 * moveCount + $1] }
		orientationDistances = DistanceTable.build(
			stateCount: Cube222State.orientationCount,
			moveCount: moveCount
		) { orientationMoves[$0 * moveCount + $1] }
	}

	private static func orientedCubies(_ orientation: Int) -> [Int] {
		var cubies = [Int](repeating: 0, count: 7)
		var remaining = orientation
		var sum = 0
		for index in stride(from: 5, through: 0, by: -1) {
			cubies[index] = (remaining % 3) << 3
			sum += remaining % 3
			remaining /= 3
		}
		cubies[6] = ((12 - sum) % 3) << 3
		return cubies
	}

	private static func apply(_ move: Int, to cubies: [Int]) -> [Int] {
		var cubies = cubies
		for _ in 0...(move % 3) {
			switch move / 3 {
			case 0: cycle(&cubies, 1, 3, 2, 0, twisting: false)
			case 1: cycle(&cubies, 0, 2, 6, 4, twisting: true)
			default: cycle(&cubies, 1, 0, 4, 5, twisting: true)
			}
		}
		return cubies
	}

	private static func cycle(_ cubies: inout [Int], _ a: Int, _ b: Int, _ c: Int, _ d: Int, twisting: Bool) {
		let small = twisting ? 8 : 0
		let large = twisting ? 16 : 0
		let last = cubies[d]
		cubies[d] = (cubies[c] + small) % 24
		cubies[c] = (cubies[b] + large) % 24
		cubies[b] = (cubies[a] + small) % 24
		cubies[a] = (last + large) % 24
	}
}
