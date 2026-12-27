struct Cube333Tables: Sendable {
	struct Phase: Sendable {
		let turns: [Int]
		let successors: [[Int]]
		let corners: [UInt16]
		let edges: [UInt16]
		let slice: [UInt16]
		let width: Int
		let cornerDepth: [UInt8]
		let edgeDepth: [UInt8]

		init(turns: [Int], corners: [UInt16], edges: [UInt16], slice: [UInt16]) {
			self.turns = turns
			self.corners = corners
			self.edges = edges
			self.slice = slice
			let stride = turns.count
			let width = slice.count / stride
			self.width = width
			successors = (0...6).map { last in
				turns.indices.filter { last == 6 || (turns[$0] / 3 != last && turns[$0] / 3 != last - 3) }
			}
			func distances(_ table: [UInt16]) -> [UInt8] {
				MoveDistances.build(count: table.count / stride * width, moves: Array(turns.indices)) { state, move in
					let a = Int(table[state / width * stride + move])
					let b = Int(slice[state % width * stride + move])
					return a * width + b
				}
			}
			cornerDepth = distances(corners)
			edgeDepth = distances(edges)
		}

		func lowerBound(_ a: Int, _ b: Int, _ s: Int) -> Int {
			Int(max(cornerDepth[a * width + s], edgeDepth[b * width + s]))
		}
	}

	static let shared = Self()
	private static let moves = Cube333Position.moves
	static let finishTurns = moves.indices.filter { $0 / 3 % 3 == 0 || $0 % 3 == 1 }

	let orientations: Phase
	let permutations: Phase
	let sliceIDs: [Int]

	private init() {
		let masks = (0..<4096).reversed().filter { $0.nonzeroBitCount == 4 }
		var ids = Array(repeating: 0, count: 4096)
		for (index, mask) in masks.enumerated() { ids[mask] = index }
		sliceIDs = ids
		let slices = masks.flatMap { mask in
			Self.moves.map { move in
				var next = 0
				for (i, source) in move.edges.order.enumerated() {
					next |= ((mask >> source) & 1) << i
				}
				return UInt16(ids[next])
			}
		}
		orientations = Phase(
			turns: Array(Self.moves.indices),
			corners: Self.orientations(Self.moves.map(\.corners), base: 3),
			edges: Self.orientations(Self.moves.map(\.edges), base: 2),
			slice: slices
		)
		let finish = Self.finishTurns.map { Self.moves[$0] }
		permutations = Phase(
			turns: Self.finishTurns,
			corners: Self.permutations(finish.map(\.corners.order)),
			edges: Self.permutations(finish.map { Array($0.edges.order.prefix(8)) }),
			slice: Self.permutations(finish.map { $0.edges.order.suffix(4).map { $0 - 8 } })
		)
	}

	func coordinates(_ position: Cube333Position) -> (twist: Int, flip: Int, slice: Int) {
		let twist = position.corners.orientation.dropLast().reduce(0) { $0 * 3 + $1 }
		let flip = position.edges.orientation.dropLast().reduce(0) { $0 * 2 + $1 }
		var mask = 0
		for (i, edge) in position.edges.order.enumerated() where edge >= 8 { mask |= 1 << i }
		return (twist, flip, sliceIDs[mask])
	}

	private static func orientations(_ turns: [Cube333Position.Pieces], base: Int) -> [UInt16] {
		let count = turns[0].order.count
		let size = (1..<count).reduce(1) { size, _ in size * base }
		var values = Array(repeating: 0, count: count)
		var table: [UInt16] = []
		table.reserveCapacity(size * turns.count)
		for id in 0..<size {
			var rest = id
			var sum = 0
			for i in (0..<(count - 1)).reversed() {
				values[i] = rest % base
				sum += values[i]
				rest /= base
			}
			values[count - 1] = (base - sum % base) % base
			for turn in turns {
				var next = 0
				for i in 0..<(count - 1) {
					next = next * base + (values[turn.order[i]] + turn.orientation[i]) % base
				}
				table.append(UInt16(next))
			}
		}
		return table
	}

	private static func permutations(_ turns: [[Int]]) -> [UInt16] {
		let count = turns[0].count
		let size = Combinatorics.factorials[count]
		var table: [UInt16] = []
		table.reserveCapacity(size * turns.count)
		for id in 0..<size {
			let pieces = Combinatorics.permutation(rank: id, count: count)
			for turn in turns {
				table.append(UInt16(Combinatorics.rank(of: turn.map { pieces[$0] })))
			}
		}
		return table
	}
}
