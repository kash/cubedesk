import Foundation

struct SolveHistory: Sendable {
	private(set) var solves: [Solve] = []
	private(set) var dates: [Double] = []
	private(set) var times: [Double] = []

	var count: Int { solves.count }

	mutating func reserveCapacity(_ capacity: Int) {
		solves.reserveCapacity(capacity)
		dates.reserveCapacity(capacity)
		times.reserveCapacity(capacity)
	}

	mutating func append(_ solve: Solve) {
		solves.append(solve)
		dates.append(Self.date(of: solve))
		times.append(Self.time(of: solve))
	}

	mutating func insert(_ solve: Solve, at index: Int) {
		solves.insert(solve, at: index)
		dates.insert(Self.date(of: solve), at: index)
		times.insert(Self.time(of: solve), at: index)
	}

	mutating func remove(at index: Int) {
		solves.remove(at: index)
		dates.remove(at: index)
		times.remove(at: index)
	}

	mutating func updateDetails(of solve: Solve, at index: Int) {
		solves[index] = solve
	}

	func insertionIndex(for solve: Solve) -> Int {
		let ties = indices(sharingDateWith: solve)
		return ties.first { solves[$0].id > solve.id } ?? ties.upperBound
	}

	func index(of solve: Solve) -> Int? {
		indices(sharingDateWith: solve).first { solves[$0].id == solve.id }
	}

	func date(at index: Int) -> Date? {
		guard dates.indices.contains(index), dates[index].isFinite else { return nil }
		return Date(timeIntervalSinceReferenceDate: dates[index])
	}

	var firstDatedIndex: Int {
		dates.firstIndex(sortedAbove: -.infinity)
	}

	static func time(of solve: Solve) -> Double {
		let time = solve.time
		return !solve.dnf && time >= 0 ? time : .infinity
	}

	private static func date(of solve: Solve) -> Double {
		solve.startedAt?.timeIntervalSinceReferenceDate ?? -.infinity
	}

	private func indices(sharingDateWith solve: Solve) -> Range<Int> {
		let date = Self.date(of: solve)
		return dates.firstIndex(sortedNotBelow: date)..<dates.firstIndex(sortedAbove: date)
	}
}
