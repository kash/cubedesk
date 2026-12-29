enum Combinatorics {
	static let factorials: [Int] = {
		var values = [1]
		for number in 1...12 {
			values.append(values[number - 1] * number)
		}
		return values
	}()

	static func parity(of permutation: some Collection<Int>) -> Int {
		var parity = 0
		var seen = 0
		for value in permutation {
			parity ^= (seen >> value).nonzeroBitCount & 1
			seen |= 1 << value
		}
		return parity
	}

	static func permutation(rank: Int, count: Int) -> [Int] {
		var remaining = Array(0..<count)
		var rank = rank
		return (0..<count).map { position in
			let weight = factorials[count - 1 - position]
			let index = rank / weight
			rank %= weight
			return remaining.remove(at: index)
		}
	}

	static func rank(of permutation: some Collection<Int>) -> Int {
		var rank = 0
		var seen = 0
		var remaining = permutation.count
		for value in permutation {
			rank = rank * remaining + value - (seen & ((1 << value) - 1)).nonzeroBitCount
			seen |= 1 << value
			remaining -= 1
		}
		return rank
	}
}
