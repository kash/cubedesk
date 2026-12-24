struct SkewbTables: Sendable {
	static let shared = SkewbTables()
	static let faceCount = 4

	let permutationMoves: LookupTable<UInt16>
	let twistMoves: LookupTable<UInt16>
	let permutationDistances: LookupTable<Int8>
	let twistDistances: LookupTable<Int8>

	private static let cornerMoves = [
		[6, 5, 10, 1],
		[9, 7, 4, 2],
		[3, 11, 8, 0],
		[10, 1, 6, 5],
		[0, 8, 11, 3],
		[7, 9, 2, 4],
		[4, 2, 9, 7],
		[11, 3, 0, 8],
		[1, 10, 5, 6],
		[8, 0, 3, 11],
		[2, 4, 7, 9],
		[5, 6, 1, 10],
	]

	private init() {
		permutationMoves = LookupTable(count: SkewbState.permutationCount * Self.faceCount)
		twistMoves = LookupTable(count: SkewbState.twistCount * Self.faceCount)

		for centers in 0..<(SkewbState.permutationCount / 12) {
			for face in 0..<Self.faceCount {
				let nextCenters = Self.turnCenters(centers, face: face)
				for corners in 0..<12 {
					permutationMoves[(centers * 12 + corners) * Self.faceCount + face] =
						nextCenters * 12 + Self.cornerMoves[corners][face]
				}
			}
		}
		for twist in 0..<SkewbState.twistCount {
			for face in 0..<Self.faceCount {
				twistMoves[twist * Self.faceCount + face] = Self.turnCorners(twist, face: face)
			}
		}

		permutationDistances = Self.distances(stateCount: SkewbState.permutationCount, moves: permutationMoves)
		twistDistances = Self.distances(stateCount: SkewbState.twistCount, moves: twistMoves)
	}

	private static func distances(stateCount: Int, moves: LookupTable<UInt16>) -> LookupTable<Int8> {
		DistanceTable.build(stateCount: stateCount, moveCount: faceCount * 2) { state, move in
			let next = moves[state * faceCount + move / 2]
			return move % 2 == 0 ? next : moves[next * faceCount + move / 2]
		}
	}

	private static func turnCenters(_ state: Int, face: Int) -> Int {
		var centers = Combinatorics.permutation(rank: state * 2, count: 6)
		if Combinatorics.parity(of: centers) == 1 {
			centers.swapAt(4, 5)
		}
		let (a, b, c) = [(0, 1, 3), (0, 4, 2), (1, 2, 5), (3, 5, 4)][face]
		let first = centers[a]
		centers[a] = centers[b]
		centers[b] = centers[c]
		centers[c] = first
		return Combinatorics.rank(of: centers) / 2
	}

	private static func turnCorners(_ state: Int, face: Int) -> Int {
		var remaining = state
		var twists: [Int] = []
		for _ in 0..<7 {
			twists.append(remaining % 3)
			remaining /= 3
		}
		var fixed = Array(twists[0..<4])
		var free = Array(twists[4..<7])
		free.append((6 - free[0] - free[1] - free[2]) % 3)

		fixed[face] = (fixed[face] + 1) % 3
		let (a, b, c) = [(0, 2, 1), (0, 1, 3), (0, 3, 2), (1, 2, 3)][face]
		let first = free[a]
		free[a] = free[b] + 2
		free[b] = free[c] + 2
		free[c] = first + 2

		return (fixed + free[0..<3]).reversed().reduce(0) { $0 * 3 + $1 % 3 }
	}
}
