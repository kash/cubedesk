import CubeDeskCore
import Foundation

struct SolveIndex: Sendable {
	struct Change {
		let old: Solve?
		let new: Solve?
	}

	private struct List: Sendable {
		var solves: [Solve]
		var revision: Int
	}

	private static let everything = SolveFilter(fromTimerOnly: false)
	private static let individualChangeLimit = 16

	private var solvesByID: [String: Solve]
	private var lists: [SolveFilter: List]
	private(set) var completedCounts: [String: Int] = [:]
	private(set) var revision = 0

	init(_ solves: [Solve] = [], preparing filters: [SolveFilter] = []) {
		solvesByID = Dictionary(minimumCapacity: solves.count)
		for solve in solves { solvesByID[solve.id] = solve }
		lists = [Self.everything: List(solves: solves.sorted(by: Solve.isNewer), revision: revision)]
		for solve in solves { count(solve, 1) }
		for filter in filters { prepare(filter) }
	}

	var count: Int { solvesByID.count }

	func solve(id: String) -> Solve? {
		solvesByID[id]
	}

	mutating func solves(_ filter: SolveFilter) -> [Solve] {
		prepare(filter)
		return lists[filter]?.solves ?? []
	}

	mutating func revision(_ filter: SolveFilter) -> Int {
		prepare(filter)
		return lists[filter]?.revision ?? revision
	}

	mutating func apply(_ changes: [Change]) {
		if changes.isEmpty { return }
		revision += 1
		for change in changes {
			if let old = change.old {
				count(old, -1)
				if change.new == nil { solvesByID[old.id] = nil }
			}
			if let new = change.new {
				count(new, 1)
				solvesByID[new.id] = new
			}
		}
		for filter in Array(lists.keys) {
			var replaced: [Solve] = []
			var removed: [Solve] = []
			var added: [Solve] = []
			for change in changes {
				let old = change.old.flatMap { filter.matches($0) ? $0 : nil }
				let new = change.new.flatMap { filter.matches($0) ? $0 : nil }
				if let old, let new, old.startedAt == new.startedAt {
					replaced.append(new)
				} else {
					if let old { removed.append(old) }
					if let new { added.append(new) }
				}
			}
			if replaced.isEmpty && removed.isEmpty && added.isEmpty { continue }
			lists[filter]?.revision = revision
			lists[filter]?.solves.replace(replaced)
			lists[filter]?.solves.update(removing: removed, adding: added, individually: Self.individualChangeLimit)
		}
	}

	mutating func restart(at revision: Int) {
		self.revision = revision
		for filter in Array(lists.keys) { lists[filter]?.revision = revision }
	}

	private mutating func prepare(_ filter: SolveFilter) {
		if lists[filter] != nil { return }
		var source = lists[Self.everything]?.solves ?? []
		if let sessionID = filter.sessionID,
			let session = lists[SolveFilter(sessionID: sessionID, fromTimerOnly: false)]
		{
			source = session.solves
		}
		lists[filter] = List(solves: source.filter(filter.matches), revision: revision)
	}

	private mutating func count(_ solve: Solve, _ change: Int) {
		guard !solve.dnf, solve.fromTimer, solve.time > 0 else { return }
		completedCounts[solve.eventType, default: 0] += change
	}
}

extension [Solve] {
	fileprivate mutating func replace(_ solves: [Solve]) {
		for solve in solves {
			let index = position(of: solve)
			if index < count, self[index].id == solve.id { self[index] = solve }
		}
	}

	fileprivate mutating func update(removing removed: [Solve], adding added: [Solve], individually limit: Int) {
		if removed.count + added.count <= limit {
			for solve in removed {
				let index = position(of: solve)
				if index < count, self[index].id == solve.id { remove(at: index) }
			}
			for solve in added { insert(solve, at: position(of: solve)) }
			return
		}

		let skipped = removed.map { position(of: $0) }.sorted()
		let incoming = added.sorted(by: Solve.isNewer)
		var output: [Solve] = []
		output.reserveCapacity(Swift.max(0, count - removed.count) + added.count)
		var nextSkipped = 0
		var nextIncoming = 0
		for index in indices {
			if nextSkipped < skipped.count, skipped[nextSkipped] == index {
				nextSkipped += 1
				continue
			}
			while nextIncoming < incoming.count, Solve.isNewer(incoming[nextIncoming], self[index]) {
				output.append(incoming[nextIncoming])
				nextIncoming += 1
			}
			output.append(self[index])
		}
		output.append(contentsOf: incoming[nextIncoming...])
		self = output
	}

	private func position(of solve: Solve) -> Int {
		var low = 0
		var high = count
		while low < high {
			let middle = (low + high) / 2
			if Solve.isNewer(self[middle], solve) { low = middle + 1 } else { high = middle }
		}
		return low
	}
}
