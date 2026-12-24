extension RandomAccessCollection where Element == Double, Index == Int {
	func firstIndex(sortedNotBelow value: Double) -> Int {
		firstIndex(sortedWhereNot: { $0 < value })
	}

	func firstIndex(sortedAbove value: Double) -> Int {
		firstIndex(sortedWhereNot: { $0 <= value })
	}

	@inline(__always)
	private func firstIndex(sortedWhereNot isBefore: (Double) -> Bool) -> Int {
		var low = startIndex
		var high = endIndex
		while low < high {
			let middle = (low + high) / 2
			if isBefore(self[middle]) {
				low = middle + 1
			} else {
				high = middle
			}
		}
		return low
	}
}
