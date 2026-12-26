extension SolveStatistics {
	public static let maximumInlineDepth = 500

	@discardableResult
	public mutating func insert(_ solve: Solve) -> Bool {
		apply([(nil, solve)])
	}

	@discardableResult
	public mutating func remove(_ solve: Solve) -> Bool {
		apply([(solve, nil)])
	}

	@discardableResult
	public mutating func replace(_ old: Solve, with new: Solve) -> Bool {
		apply([(old, new)])
	}

	@discardableResult
	public mutating func apply(_ changes: [(old: Solve?, new: Solve?)]) -> Bool {
		var firstChange: Int?
		var isApplied = true
		for change in changes where isApplied {
			isApplied = edit(change.old, change.new, firstChange: &firstChange)
		}
		if let firstChange { updateTrackers(from: firstChange) }
		return isApplied
	}

	private mutating func edit(_ old: Solve?, _ new: Solve?, firstChange: inout Int?) -> Bool {
		let new = new.flatMap { filter.matches($0) ? $0 : nil }
		guard let old, filter.matches(old), let oldIndex = history.index(of: old) else {
			guard let new else { return true }
			let index = history.insertionIndex(for: new)
			guard isInline(index) else { return false }
			add(new, at: index)
			firstChange = min(firstChange ?? index, index)
			return true
		}
		guard let new else {
			guard isInline(oldIndex) else { return false }
			subtract(old, at: oldIndex)
			firstChange = min(firstChange ?? oldIndex, oldIndex)
			return true
		}
		if hasSameStatistics(old, new) {
			history.updateDetails(of: new, at: oldIndex)
			return true
		}

		let keepsPlace = old.startedAt == new.startedAt
		let index = keepsPlace ? oldIndex : min(oldIndex, history.insertionIndex(for: new))
		guard isInline(index) else { return false }
		subtract(old, at: oldIndex)
		add(new, at: keepsPlace ? oldIndex : history.insertionIndex(for: new))
		firstChange = min(firstChange ?? index, index)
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
