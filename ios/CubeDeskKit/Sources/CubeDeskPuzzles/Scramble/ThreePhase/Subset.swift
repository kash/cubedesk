enum Subset {
	@inline(__always)
	static func rank(_ mask: Int, size: Int) -> Int {
		var remaining = mask
		var rank = 0
		var size = size
		while remaining != 0 && size > 0 {
			let position = Int.bitWidth - 1 - remaining.leadingZeroBitCount
			rank += Combinatorics.binomials[position << 5 | size]
			remaining ^= 1 << position
			size -= 1
		}
		return rank
	}

	static func mask(rank: Int, positions: Int, size: Int) -> Int {
		var rank = rank
		var size = size
		var mask = 0
		for position in stride(from: positions - 1, through: 0, by: -1) where size > 0 {
			let weight = Combinatorics.binomials[position << 5 | size]
			if rank >= weight {
				rank -= weight
				size -= 1
				mask |= 1 << position
			}
		}
		return mask
	}

	@inline(__always)
	static func permute(_ mask: Int, using destinations: LookupTable<UInt8>, row: Int) -> Int {
		var remaining = mask
		var result = 0
		while remaining != 0 {
			let position = remaining.trailingZeroBitCount
			result |= 1 << destinations[row * 24 + position]
			remaining &= remaining - 1
		}
		return result
	}

	@inline(__always)
	static func normalized(_ mask: Int, positions: Int) -> Int {
		mask >> (positions - 1) & 1 == 1 ? ~mask & (1 << positions - 1) : mask
	}
}
