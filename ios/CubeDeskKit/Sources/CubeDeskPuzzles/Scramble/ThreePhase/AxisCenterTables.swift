struct AxisCenterTables: Sendable {
	static let shared = AxisCenterTables()
	static let stateCount = 15582
	static let solvedMask = 0xff
	private static let reducedRawCount = 203_490
	private static let phaseOneMoveCount = 27

	let moves: LookupTable<Int32>
	let distances: LookupTable<Int8>
	private let representatives: LookupTable<Int32>

	private init() {
		let rotations = WideRotations.shared
		let representatives = LookupTable<Int32>(count: Self.stateCount)
		let states = LookupTable<Int32>(repeating: -1, count: Self.reducedRawCount)
		var count = 0
		for raw in 0..<Self.reducedRawCount where states[raw] == -1 {
			let mask = Subset.mask(rank: raw, positions: 24, size: 8)
			for rotation in 0..<WideRotations.count {
				let rotated = Subset.permute(mask, using: rotations.destinations, row: rotation)
				if Self.isReduced(rotated) {
					states[Subset.rank(rotated, size: 8)] = count << 6 | rotations.inverses[rotation]
				}
			}
			representatives[count] = raw
			count += 1
		}

		func state(of mask: Int) -> Int {
			for rotation in 0..<WideRotations.count {
				let rotated = Subset.permute(mask, using: rotations.destinations, row: rotation)
				if Self.isReduced(rotated) {
					let state = states[Subset.rank(rotated, size: 8)]
					return state & ~0x3f | rotations.product(rotation, state & 0x3f)
				}
			}
			return 0
		}

		let moves = Self.moveTable(representatives: representatives, state: state)
		states.base.deallocate()

		self.representatives = representatives
		self.moves = moves
		distances = DistanceTable.build(
			stateCount: Self.stateCount,
			moveCount: Self.phaseOneMoveCount
		) { moves[$0 * WideMoves.count + $1] >> 6 }
	}

	func state(of mask: Int) -> (center: Int, rotation: Int) {
		let rotations = WideRotations.shared
		for rotation in 0..<WideRotations.count {
			let rotated = Subset.permute(mask, using: rotations.destinations, row: rotation)
			if let center = index(ofRepresentative: Subset.rank(rotated, size: 8)) {
				return (center, rotation)
			}
		}
		return (0, 0)
	}

	private func index(ofRepresentative raw: Int) -> Int? {
		var low = 0
		var high = representatives.count
		while low < high {
			let middle = (low + high) / 2
			if representatives[middle] < raw {
				low = middle + 1
			} else {
				high = middle
			}
		}
		return low < representatives.count && representatives[low] == raw ? low : nil
	}

	private static func isReduced(_ mask: Int) -> Bool {
		mask >> 21 == 0
	}

	private static func moveTable(
		representatives: LookupTable<Int32>,
		state: (Int) -> Int
	) -> LookupTable<Int32> {
		let rotations = WideRotations.shared
		let turns = WideMoves.shared.centerDestinations
		let table = LookupTable<Int32>(repeating: -1, count: stateCount * WideMoves.count)

		for index in 0..<stateCount {
			let mask = Subset.mask(rank: representatives[index], positions: 24, size: 8)
			for move in 0..<WideMoves.count where move % 3 != 1 && table[index * WideMoves.count + move] == -1 {
				let next = state(Subset.permute(mask, using: turns, row: move))
				table[index * WideMoves.count + move] = next
				let inverseMove = rotations.move(move / 3 * 3 + 2 - move % 3, rotatedBy: next & 0x3f)
				let inverse = (next >> 6) * WideMoves.count + inverseMove
				if table[inverse] == -1 {
					table[inverse] = index << 6 | rotations.inverses[next & 0x3f]
				}
			}
		}

		for index in 0..<stateCount {
			for move in stride(from: 0, to: WideMoves.count, by: 3) {
				let next = table[index * WideMoves.count + move]
				let secondMove = rotations.move(move, rotatedBy: next & 0x3f)
				let last = table[(next >> 6) * WideMoves.count + secondMove]
				table[index * WideMoves.count + move + 1] =
					last & ~0x3f | rotations.product(next & 0x3f, last & 0x3f)
			}
		}
		return table
	}
}
