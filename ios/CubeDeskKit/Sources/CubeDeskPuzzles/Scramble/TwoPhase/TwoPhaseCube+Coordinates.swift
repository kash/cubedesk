extension TwoPhaseCube {
	init(cornerRank: Int, twist: Int, edgeRank: Int, flip: Int) {
		self = .solved
		setCornerRank(cornerRank)
		self.twist = twist
		let order = Combinatorics.permutation(rank: edgeRank, count: 12)
		for position in 0..<12 {
			edges[position] = UInt8(order[position])
		}
		self.flip = flip
	}

	var flip: Int {
		get {
			var value = 0
			for position in 0..<11 {
				value = value << 1 | Int(edges[position] >> 4 & 1)
			}
			return value
		}
		set {
			var parity: UInt8 = 0
			for position in 0..<11 {
				let bit = UInt8(newValue >> (10 - position) & 1)
				edges[position] = edges[position] & 0xf | bit << 4
				parity ^= bit
			}
			edges[11] = edges[11] & 0xf | parity << 4
		}
	}

	var twist: Int {
		get {
			var value = 0
			for position in 0..<7 {
				value = value * 3 + Int(corners[position] >> 4)
			}
			return value
		}
		set {
			var remaining = newValue
			var sum = 0
			for position in stride(from: 6, through: 0, by: -1) {
				corners[position] = corners[position] & 0xf | UInt8(remaining % 3) << 4
				sum += remaining % 3
				remaining /= 3
			}
			corners[7] = corners[7] & 0xf | UInt8((15 - sum) % 3) << 4
		}
	}

	var cornerRank: Int {
		var rank = 0
		var seen = 0
		for position in 0..<8 {
			let corner = Int(corners[position] & 0xf)
			rank = rank * (8 - position) + corner - (seen & ((1 << corner) - 1)).nonzeroBitCount
			seen |= 1 << corner
		}
		return rank
	}

	var verticalEdgeRank: Int {
		var rank = 0
		var seen = 0
		for position in 0..<8 {
			let edge = Int(edges[position] & 0xf)
			rank = rank * (8 - position) + edge - (seen & ((1 << edge) - 1)).nonzeroBitCount
			seen |= 1 << edge
		}
		return rank
	}

	var middleEdgeRank: Int {
		var rank = 0
		for position in 8..<12 {
			let edge = edges[position] & 0xf
			rank *= 12 - position
			for later in (position + 1)..<12 where edges[later] & 0xf < edge {
				rank += 1
			}
		}
		return rank
	}

	var middleSlice: Int {
		var value = 494
		var remaining = 4
		for position in stride(from: 11, through: 0, by: -1) where edges[position] & 0xc == 8 {
			value -= Combinatorics.binomials[position << 5 | remaining]
			remaining -= 1
		}
		return value
	}

	var topCornerCombination: Int {
		var value = 0
		var remaining = 4
		for position in stride(from: 7, through: 0, by: -1) where corners[position] & 0xc == 0 {
			value += Combinatorics.binomials[position << 5 | remaining]
			remaining -= 1
		}
		return value
	}

	mutating func setCornerRank(_ rank: Int) {
		let order = Combinatorics.permutation(rank: rank, count: 8)
		for position in 0..<8 {
			corners[position] = corners[position] & 0xf0 | UInt8(order[position])
		}
	}

	mutating func setVerticalEdgeRank(_ rank: Int) {
		let order = Combinatorics.permutation(rank: rank, count: 8)
		for position in 0..<8 {
			edges[position] = edges[position] & 0xf0 | UInt8(order[position])
		}
	}

	mutating func setMiddleEdgeRank(_ rank: Int) {
		let order = Combinatorics.permutation(rank: rank, count: 4)
		for position in 0..<4 {
			edges[position + 8] = edges[position + 8] & 0xf0 | UInt8(order[position] + 8)
		}
	}

	mutating func setMiddleSlice(_ slice: Int) {
		let isMiddle = Self.combination(494 - slice, positions: 12)
		var middle: UInt8 = 8
		var vertical: UInt8 = 0
		for position in 0..<12 {
			edges[position] = isMiddle[position] ? middle : vertical
			middle += isMiddle[position] ? 1 : 0
			vertical += isMiddle[position] ? 0 : 1
		}
	}

	mutating func setTopCornerCombination(_ combination: Int) {
		let isTop = Self.combination(combination, positions: 8)
		var top: UInt8 = 0
		var bottom: UInt8 = 4
		for position in 0..<8 {
			corners[position] = isTop[position] ? top : bottom
			top += isTop[position] ? 1 : 0
			bottom += isTop[position] ? 0 : 1
		}
	}

	private static func combination(_ index: Int, positions: Int) -> [Bool] {
		var isChosen = [Bool](repeating: false, count: positions)
		var index = index
		var remaining = 4
		for position in stride(from: positions - 1, through: 0, by: -1) {
			let weight = Combinatorics.binomials[position << 5 | remaining]
			if remaining > 0 && index >= weight {
				index -= weight
				remaining -= 1
				isChosen[position] = true
			}
		}
		return isChosen
	}
}
