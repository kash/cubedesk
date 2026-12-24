extension SolveStatistics {
	public static let maximumInlineDepth = 500

	@discardableResult
	public mutating func insert(_ solve: Solve) -> Bool {
		guard filter.matches(solve) else { return true }
		let index = history.insertionIndex(for: solve)
		guard isInline(index) else { return false }
		add(solve, at: index)
		updateTrackers(from: index)
		return true
	}

	@discardableResult
	public mutating func remove(_ solve: Solve) -> Bool {
		guard filter.matches(solve), let index = history.index(of: solve) else { return true }
		guard isInline(index) else { return false }
		subtract(solve, at: index)
		updateTrackers(from: index)
		return true
	}

	@discardableResult
	public mutating func replace(_ old: Solve, with new: Solve) -> Bool {
		guard filter.matches(old), let oldIndex = history.index(of: old) else { return insert(new) }
		guard filter.matches(new) else { return remove(old) }
		if hasSameStatistics(old, new) {
			history.updateDetails(of: new, at: oldIndex)
			return true
		}

		let keepsPlace = old.startedAt == new.startedAt
		let firstChange = keepsPlace ? oldIndex : min(oldIndex, history.insertionIndex(for: new))
		guard isInline(firstChange) else { return false }
		subtract(old, at: oldIndex)
		add(new, at: keepsPlace ? oldIndex : history.insertionIndex(for: new))
		updateTrackers(from: firstChange)
		return true
	}

	private func isInline(_ index: Int) -> Bool {
		solveCount - index <= Self.maximumInlineDepth
	}

	private func hasSameStatistics(_ old: Solve, _ new: Solve) -> Bool {
		old.id == new.id && old.time == new.time && old.rawTime == new.rawTime && old.dnf == new.dnf
			&& old.plusTwo == new.plusTwo && old.startedAt == new.startedAt
	}

	private mutating func add(_ solve: Solve, at index: Int) {
		history.insert(solve, at: index)
		let time = history.times[index]
		if time < .infinity { sortedTimes.insert(time, at: sortedTimes.firstIndex(sortedNotBelow: time)) }
		totals.add(solve)
	}

	private mutating func subtract(_ solve: Solve, at index: Int) {
		let time = history.times[index]
		if time < .infinity { sortedTimes.remove(at: sortedTimes.firstIndex(sortedNotBelow: time)) }
		history.remove(at: index)
		totals.subtract(solve)
	}

	private mutating func updateTrackers(from index: Int) {
		singles.update(from: index, times: history.times)
		for tracker in averages.indices {
			averages[tracker].update(from: index, times: history.times)
		}
	}
}
