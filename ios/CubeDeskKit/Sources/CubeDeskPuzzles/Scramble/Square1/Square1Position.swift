struct Square1Position: Sendable {
	static let solved = Self(
		top: [0, 0, 1, 2, 2, 3, 4, 4, 5, 6, 6, 7],
		bottom: [8, 9, 9, 10, 11, 11, 12, 13, 13, 14, 15, 15],
		flipped: false
	)
	static let corners = [0, 2, 4, 6, 9, 11, 13, 15]
	static let edges = [7, 1, 3, 5, 8, 10, 12, 14]
	static let parity = 1 << 24

	let top: [Int]
	let bottom: [Int]
	let flipped: Bool

	var shape: Int {
		let slots = top + bottom
		var pieces: [Int] = []
		var mask = 0
		for i in slots.indices where i == 0 || slots[i] != slots[i - 1] {
			mask |= 1 << i
			pieces.append(slots[i])
		}
		return mask | (Combinatorics.parity(of: pieces) * Self.parity)
	}

	static func random(shape: Int, using random: inout some RandomNumberGenerator) -> Self {
		var corners = random.permutation(8)
		var edges = random.permutation(8)
		var slots: [Int] = []
		for i in 0..<24 {
			if shape & (1 << i) == 0 {
				slots.append(slots[i - 1])
			} else if i < 23 && shape & (1 << (i + 1)) == 0 {
				slots.append(Self.corners[corners.removeLast()])
			} else {
				slots.append(Self.edges[edges.removeLast()])
			}
		}
		return Self(top: Array(slots.prefix(12)), bottom: Array(slots.suffix(12)), flipped: random.int(2) == 1)
	}

	private static func rotate(_ layer: [Int], by amount: Int) -> [Int] {
		let start = (12 - amount) % 12
		return Array(layer[start...] + layer[..<start])
	}

	func sliced(_ turn: Square1Turn) -> Self {
		let a = Self.rotate(top, by: turn.top)
		let b = Self.rotate(bottom, by: turn.bottom)
		return Self(top: b.prefix(6) + a.suffix(6), bottom: a.prefix(6) + b.suffix(6), flipped: !flipped)
	}

	private func twoSlices(remaining: Int = 2, visit: ([Int]) -> Bool) -> Bool {
		if remaining == 0 {
			func key(_ layer: [Int]) -> [Int] {
				let start = layer.indices.min { layer[$0] < layer[$1] } ?? 0
				return Self.rotate(layer, by: -start)
			}
			return visit(key(top) + key(bottom))
		}
		func aligned(_ layer: [Int], _ i: Int) -> Bool {
			layer[i] != layer[(i + 11) % 12] && layer[(i + 6) % 12] != layer[(i + 5) % 12]
		}
		for i in 0..<12 where aligned(top, i) {
			for j in 0..<12 where aligned(bottom, j) {
				let next = sliced(Square1Turn(top: -i, bottom: -j))
				if next.twoSlices(remaining: remaining - 1, visit: visit) { return true }
			}
		}
		return false
	}

	private func nearby() -> Set<[Int]> {
		var positions = Set<[Int]>()
		_ = twoSlices {
			positions.insert($0)
			return false
		}
		return positions
	}

	private static let even = solved.nearby()
	private static let odd = solved.sliced(.zero).nearby()

	func tooClose(slices: Int) -> Bool {
		guard slices <= (flipped ? 5 : 4) else { return false }
		if !flipped { return twoSlices(visit: Self.even.contains) }
		return twoSlices(visit: Self.odd.contains) || sliced(.zero).twoSlices(visit: Self.even.contains)
	}
}
