struct EdgePairTransforms: Sendable {
	static let shared = EdgePairTransforms()
	static let identityMove = 17

	let positions: LookupTable<UInt8>
	let labels: LookupTable<UInt8>

	private static let turns: [[[Int]]] = [
		[[0, 4, 1, 5], [12, 16, 13, 17]],
		[[5, 10, 6, 11], [17, 22, 18, 23]],
		[[0, 11, 3, 8], [12, 23, 15, 20]],
		[[2, 7, 3, 6], [14, 19, 15, 18]],
		[[4, 8, 7, 9], [16, 20, 19, 21]],
		[[1, 9, 2, 10], [13, 21, 14, 22]],
	]
	private static let wideSwaps = [
		[(9, 11), (20, 22)],
		[(1, 3), (12, 14)],
		[(5, 7), (16, 18)],
		[(8, 10), (21, 23)],
	]

	private init() {
		positions = LookupTable(count: (WideMoves.phaseThree.count + 1) * 8 * 12)
		labels = LookupTable(count: (WideMoves.phaseThree.count + 1) * 8 * 12)
		for (index, move) in (WideMoves.phaseThree + [nil]).enumerated() {
			var slots = Array(0..<24).map { $0 % 12 }
			if let move {
				Self.apply(move, to: &slots)
			}
			for rotation in 0..<8 {
				var rotated = slots
				Self.rotate(&rotated, by: rotation)
				for position in 0..<12 {
					positions[(index << 3 | rotation) * 12 + position] = rotated[position]
					labels[(index << 3 | rotation) * 12 + rotated[12 + position]] = position
				}
			}
		}
	}

	@inline(__always)
	func apply(_ transform: Int, to edges: UnsafePointer<UInt8>, into result: UnsafeMutablePointer<UInt8>) {
		let positions = positions.base + transform * 12
		let labels = labels.base + transform * 12
		for index in 0..<12 {
			result[index] = labels[Int(edges[Int(positions[index])])]
		}
	}

	private static func apply(_ move: Int, to slots: inout [Int]) {
		for cycle in turns[move / 3 % 6] {
			turn(cycle, by: move % 3 + 1, in: &slots)
		}
		if move >= 18 {
			for (a, b) in wideSwaps[move / 3 - 6] {
				slots.swapAt(a, b)
			}
		}
	}

	private static func turn(_ cycle: [Int], by power: Int, in slots: inout [Int]) {
		let values = cycle.map { slots[$0] }
		for index in cycle.indices {
			slots[cycle[(index + power) % cycle.count]] = values[index]
		}
	}

	private static func rotate(_ slots: inout [Int], by rotation: Int) {
		for _ in 0..<(rotation / 2) {
			for cycle in [
				[11, 17, 10, 18], [5, 22, 6, 23], [1, 14, 3, 12],
				[4, 21, 7, 20], [8, 16, 9, 19], [0, 13, 2, 15],
			] {
				turn(cycle, by: 1, in: &slots)
			}
			for (a, b) in [
				(4, 17), (5, 16), (11, 20), (8, 23), (7, 18), (6, 19),
				(9, 22), (10, 21), (1, 13), (0, 12), (3, 15), (2, 14),
			] {
				slots.swapAt(a, b)
			}
		}
		if rotation % 2 == 1 {
			apply(19, to: &slots)
			apply(28, to: &slots)
		}
	}
}
