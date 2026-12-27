struct WingLinks: Sendable {
	private typealias Permutation = SIMD16<UInt8>
	private static let identity = Permutation((0..<16).map(UInt8.init))

	private struct Transform: Sendable {
		let from: Permutation
		let to: Permutation

		init(move: Cube444Move) {
			var from = identity
			var to = identity
			for i in 0..<12 {
				from[i] = UInt8(move.wings[i])
				to[move.wings[i + 12] - 12] = UInt8(i)
			}
			self.from = from
			self.to = to
		}

		init(symmetry: Int) {
			let up = symmetry & 1
			let front = (symmetry >> 1) & 1
			let flip = [up, up ^ front, front]
			let image = (0..<6).map { face in
				let axis = face % 3
				let offset = (face / 3) ^ flip[axis]
				return (symmetry >= 4 ? 2 - axis : axis) + offset * 3
			}
			var from = identity
			var to = identity
			for (i, pair) in Cube444Move.pairs.enumerated() {
				let j = Cube444Move.pairs.firstIndex { $0.contains(image[pair[0]]) && $0.contains(image[pair[1]]) }!
				to[i] = UInt8(j)
				from[j] = UInt8(i)
			}
			self.from = from
			self.to = to
		}

		func apply(_ links: Permutation) -> Permutation {
			to[links[from]]
		}
	}

	private static let turns: [Transform?] = Cube444Move.all.map { move in
		Cube444Move.pairing.contains { $0.id == move.id } ? Transform(move: move) : nil
	}
	private let links: Permutation

	static func pair(_ wings: [Int]) -> (links: Self, parity: Int)? {
		var occupied = 0
		var flipped = 0
		var other = identity
		for i in 0..<12 {
			let piece = wings[i]
			let bit = 1 << (piece % 12)
			if occupied & bit != 0 { return nil }
			occupied |= bit
			flipped ^= piece / 12
			other[wings[12 + i] % 12] = UInt8(i)
		}
		guard flipped == 0 else { return nil }
		let permutation = wings.prefix(12).map { $0 % 12 }
		var links = identity
		for i in 0..<12 { links[i] = other[permutation[i]] }
		return (Self(links: links), Combinatorics.parity(of: permutation))
	}

	func turned(_ id: Int) -> Self {
		Self(links: Self.turns[id]!.apply(links))
	}

	private struct Index: Sendable {
		private static let evenSuffixes = 20_160
		private let symmetries = (0..<8).map(Transform.init(symmetry:))
		private var groups = [UInt16](repeating: 0, count: 1 << 16)
		private var unused = [UInt16](repeating: 0, count: 1 << 16)
		private var choices = [UInt8](repeating: 0, count: 1 << 16)
		private(set) var size = 0

		private static func prefix(_ v: Permutation) -> Int {
			(Int(v[0]) << 12) | (Int(v[1]) << 8) | (Int(v[2]) << 4) | Int(v[3])
		}

		private static func used(_ v: Permutation) -> Int {
			(1 << v[0]) | (1 << v[1]) | (1 << v[2]) | (1 << v[3])
		}

		init() {
			var count = 0
			for i in choices.indices {
				var head = identity
				for j in 0..<4 { head[j] = UInt8((i >> (12 - j * 4)) & 15) }
				let bits = Self.used(head)
				guard bits < 4096, bits.nonzeroBitCount == 4 else { continue }
				var minimum = Int.max
				for (s, symmetry) in symmetries.enumerated() {
					let rotated = symmetry.apply(head)
					let key = Self.prefix(rotated)
					if key <= minimum {
						choices[i] = (key == minimum ? choices[i] : 0) | (1 << s)
						minimum = key
						unused[i] = UInt16(4095 ^ Self.used(rotated))
					}
				}
				if minimum == i {
					groups[i] = UInt16(count)
					count += 1
				} else {
					groups[i] = groups[minimum]
				}
			}
			size = count * Self.evenSuffixes
		}

		func key(_ links: Permutation) -> Int {
			let head = Self.prefix(links)
			var best = Int.max
			var options = choices[head]
			while options != 0 {
				let rotated = symmetries[options.trailingZeroBitCount].apply(links)
				var remaining = Int(unused[head])
				var value = 0
				for i in 4..<10 {
					let bit = 1 << rotated[i]
					value = value * (12 - i) + (remaining & (bit - 1)).nonzeroBitCount
					remaining ^= bit
				}
				best = min(best, value)
				options &= options - 1
			}
			return Int(groups[head]) * Self.evenSuffixes + best
		}
	}

	struct Distances: Sendable {
		private static let maxDepth = 9
		private let index: Index
		private let table: [UInt8]

		init() {
			let index = Index()
			var table = [UInt8](repeating: 0, count: index.size / 2)
			let solved = index.key(identity)
			table[solved >> 1] = 1 << (4 * (solved & 1))
			let turns = WingLinks.turns.compactMap { $0 }
			var frontier = [identity]
			for depth in 1...Self.maxDepth {
				var next: [Permutation] = []
				for links in frontier {
					for turn in turns {
						let moved = turn.apply(links)
						let key = index.key(moved)
						let shift = 4 * (key & 1)
						if (table[key >> 1] >> shift) & 15 != 0 { continue }
						table[key >> 1] |= UInt8(depth + 1) << shift
						if depth < Self.maxDepth { next.append(moved) }
					}
				}
				frontier = next
			}
			self.index = index
			self.table = table
		}

		func steps(_ links: WingLinks) -> Int {
			let key = index.key(links.links)
			let entry = (table[key >> 1] >> (4 * (key & 1))) & 15
			return entry == 0 ? Self.maxDepth + 1 : Int(entry) - 1
		}
	}
}
