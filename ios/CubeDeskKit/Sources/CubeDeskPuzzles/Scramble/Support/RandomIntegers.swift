extension RandomNumberGenerator {
	mutating func int(_ upperBound: Int) -> Int {
		let range: UInt64 = 1 << 32
		let limit = range - range % UInt64(upperBound)
		var value = UInt64(UInt32(truncatingIfNeeded: next()))
		while value >= limit {
			value = UInt64(UInt32(truncatingIfNeeded: next()))
		}
		return Int(value % UInt64(upperBound))
	}

	mutating func permutation(_ size: Int) -> [Int] {
		var values = Array(0..<size)
		for index in stride(from: size - 1, to: 0, by: -1) {
			values.swapAt(index, int(index + 1))
		}
		return values
	}
}
