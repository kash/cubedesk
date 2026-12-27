struct Square1Permutations: Sendable {
	static let shared = Self()
	private static let subsets = 70
	private static let permutations = 40_320

	private let ids: [Int]
	private let subset: [Int]
	private let swaps: [UInt16]
	private let cornerDepth: [UInt8]
	private let edgeDepth: [UInt8]

	private static func edgeExchange(_ move: Int) -> Int {
		move < 16 ? move : ((move + 4) & 12) | ((move + 1) & 3)
	}

	private init() {
		var ids = Array(repeating: -1, count: Self.permutations)
		var masks: [Int: Int] = [:]
		var representatives: [[Int]] = []
		var subset: [Int] = []
		var swaps = [UInt16](repeating: 0, count: Self.permutations * 16)
		var subsetSwaps = Array(repeating: 0, count: Self.subsets * 16)

		func register(_ pieces: [Int]) -> Int {
			let known = ids[Combinatorics.rank(of: pieces)]
			if known >= 0 { return known }
			let id = representatives.count
			representatives.append(pieces)
			let mask = pieces.reduce(0) { ($0 << 1) | ($1 >> 2) }
			if masks[mask] == nil { masks[mask] = masks.count }
			subset.append(masks[mask]!)
			for angle in 0..<16 {
				let renamed = pieces.map { piece in
					let turn = piece < 4 ? angle >> 2 : angle & 3
					return (piece & 4) | ((piece + turn) & 3)
				}
				ids[Combinatorics.rank(of: renamed)] = id * 16 + angle
			}
			return id * 16
		}

		_ = register(Array(0..<8))
		var id = 0
		while id < representatives.count {
			for move in 0..<16 {
				var exchanged = representatives[id]
				for i in 0..<2 {
					exchanged.swapAt(((move >> 2) + i) % 4, 4 + (move + i) % 4)
				}
				let next = register(exchanged)
				subsetSwaps[subset[id] * 16 + move] = subset[next >> 4]
				for angle in 0..<16 {
					let upper = ((next & 12) + (angle & 12)) & 12
					let lower = (next + angle) & 3
					swaps[(id * 16 + angle) * 16 + move] = UInt16((next & ~15) | upper | lower)
				}
			}
			id += 1
		}

		func distances(edges: Bool) -> [UInt8] {
			let count = Self.permutations / 16 * Self.subsets * 2
			return MoveDistances.build(count: count, moves: Array(0..<32)) { key, move in
				let permutation = key / (Self.subsets * 2)
				let mask = (key >> 1) % Self.subsets
				let corner = move & 15
				let edge = Self.edgeExchange(move)
				let next = Int(swaps[permutation * 256 + (edges ? edge : corner)]) >> 4
				let nextMask = subsetSwaps[mask * 16 + (edges ? corner : edge)]
				return (next * Self.subsets + nextMask) * 2 + (1 - (key & 1))
			}
		}
		self.ids = ids
		self.swaps = swaps
		self.subset = subset
		cornerDepth = distances(edges: false)
		edgeDepth = distances(edges: true)
	}

	func solve(_ state: Square1Position, path: inout [Square1Turn]) {
		let top = state.top[0] == state.top[1] ? 0 : 1
		let bottom = state.bottom[0] == state.bottom[1] ? 0 : 1

		func permutation(edges: Bool) -> Int {
			let pieces = edges ? Square1Position.edges : Square1Position.corners
			func read(_ layer: [Int], _ start: Int) -> [Int] {
				[0, 3, 6, 9].map { i in
					let piece = layer[(i + start + (edges ? 11 : 0)) % 12]
					return pieces.firstIndex(of: piece)!
				}
			}
			let order = read(state.top, top) + read(state.bottom, bottom)
			return ids[Combinatorics.rank(of: order)]
		}

		var moves: [Int] = []
		func search(_ cp: Int, _ ep: Int, remaining: Int) -> Bool {
			if remaining == 0 { return cp == ep && cp < 16 }
			let flip = remaining & 1
			let c = cp >> 4
			let e = ep >> 4
			if cornerDepth[(c * Self.subsets + subset[e]) * 2 + flip] > remaining ||
				edgeDepth[(e * Self.subsets + subset[c]) * 2 + flip] > remaining {
				return false
			}
			for move in 0..<32 {
				let nextC = Int(swaps[cp * 16 + (move & 15)])
				let nextE = Int(swaps[ep * 16 + Self.edgeExchange(move)])
				if search(nextC, nextE, remaining: remaining - 1) {
					moves.append(move)
					return true
				}
			}
			return false
		}

		var cp = permutation(edges: false)
		let ep = permutation(edges: true)
		var depth = state.flipped ? 1 : 0
		while !search(cp, ep, remaining: depth) { depth += 2 }
		var up = top
		var down = bottom
		for move in moves.reversed() {
			let corner = move & 15
			let upper = (move < 16 ? 1 : 0) - 3 * (corner >> 2)
			let lower = (move < 16 ? 1 : 0) - 3 * (corner & 3)
			path.append(Square1Turn(top: upper - up, bottom: lower - down))
			up = upper
			down = lower
			cp = Int(swaps[cp * 16 + corner])
		}
		path.append(Square1Turn(top: 3 * (cp >> 2) - up, bottom: 3 * (cp & 3) + 1 - down))
	}
}
