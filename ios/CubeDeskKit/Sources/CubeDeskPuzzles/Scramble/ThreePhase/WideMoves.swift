struct WideMoves: Sendable {
	struct Group: Sendable {
		let face: Int
		let moves: Range<Int>
	}

	static let shared = WideMoves()
	static let count = 36
	static let names = [
		"U", "U2", "U'", "R", "R2", "R'", "F", "F2", "F'",
		"D", "D2", "D'", "L", "L2", "L'", "B", "B2", "B'",
		"Uw", "Uw2", "Uw'", "Rw", "Rw2", "Rw'", "Fw", "Fw2", "Fw'",
	]
	static let phaseTwo = Array(0..<18) + [19, 21, 22, 23, 25]
	static let phaseThree = [0, 1, 2, 4, 6, 7, 8, 9, 10, 11, 13, 15, 16, 17, 19, 22, 25]

	let centerSources: LookupTable<UInt8>
	let centerDestinations: LookupTable<UInt8>
	let edgeSources: LookupTable<UInt8>
	let edgeDestinations: LookupTable<UInt8>
	let phaseTwoGroups: [Group]
	let phaseThreeGroups: [Group]

	private static let centerCycles = [
		[[0, 1, 2, 3]],
		[[16, 17, 18, 19]],
		[[8, 9, 10, 11]],
		[[4, 5, 6, 7]],
		[[20, 21, 22, 23]],
		[[12, 13, 14, 15]],
		[[0, 1, 2, 3], [8, 20, 12, 16], [9, 21, 13, 17]],
		[[16, 17, 18, 19], [1, 15, 5, 9], [2, 12, 6, 10]],
		[[8, 9, 10, 11], [2, 19, 4, 21], [3, 16, 5, 22]],
		[[4, 5, 6, 7], [10, 18, 14, 22], [11, 19, 15, 23]],
		[[20, 21, 22, 23], [0, 8, 4, 14], [3, 11, 7, 13]],
		[[12, 13, 14, 15], [1, 20, 7, 18], [0, 23, 6, 17]],
	]
	private static let edgeCycles = [
		[[0, 1, 2, 3], [12, 13, 14, 15]],
		[[11, 15, 10, 19], [23, 3, 22, 7]],
		[[0, 11, 6, 8], [12, 23, 18, 20]],
		[[4, 5, 6, 7], [16, 17, 18, 19]],
		[[1, 20, 5, 21], [13, 8, 17, 9]],
		[[2, 9, 4, 10], [14, 21, 16, 22]],
		[[0, 1, 2, 3], [12, 13, 14, 15], [9, 22, 11, 20]],
		[[11, 15, 10, 19], [23, 3, 22, 7], [2, 16, 6, 12]],
		[[0, 11, 6, 8], [12, 23, 18, 20], [3, 19, 5, 13]],
		[[4, 5, 6, 7], [16, 17, 18, 19], [8, 23, 10, 21]],
		[[1, 20, 5, 21], [13, 8, 17, 9], [14, 0, 18, 4]],
		[[2, 9, 4, 10], [14, 21, 16, 22], [7, 15, 1, 17]],
	]

	private init() {
		(centerSources, centerDestinations) = Self.permutations(Self.centerCycles)
		(edgeSources, edgeDestinations) = Self.permutations(Self.edgeCycles)
		phaseTwoGroups = Self.groups(Self.phaseTwo)
		phaseThreeGroups = Self.groups(Self.phaseThree)
	}

	@inline(__always)
	static func isRedundant(face: Int, after lastFace: Int) -> Bool {
		lastFace >= face && (lastFace - face) % 3 == 0
	}

	private static func permutations(_ cycles: [[[Int]]]) -> (LookupTable<UInt8>, LookupTable<UInt8>) {
		let sources = LookupTable<UInt8>(count: count * 24)
		let destinations = LookupTable<UInt8>(count: count * 24)
		for (face, faceCycles) in cycles.enumerated() {
			for power in 1...3 {
				let row = (face * 3 + power - 1) * 24
				for position in 0..<24 {
					sources[row + position] = position
					destinations[row + position] = position
				}
				for cycle in faceCycles {
					for (index, source) in cycle.enumerated() {
						let destination = cycle[(index + power) % 4]
						sources[row + destination] = source
						destinations[row + source] = destination
					}
				}
			}
		}
		return (sources, destinations)
	}

	private static func groups(_ moves: [Int]) -> [Group] {
		(0..<9).map { face in
			let first = moves.firstIndex { $0 / 3 == face } ?? 0
			return Group(face: face, moves: first..<(first + moves.count { $0 / 3 == face }))
		}
	}
}
