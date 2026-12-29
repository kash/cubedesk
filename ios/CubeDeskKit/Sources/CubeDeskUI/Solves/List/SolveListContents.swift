import CubeDeskCore
import Foundation

final class SolveListContents: Sendable {
	struct Section: Sendable {
		let day: Date?
		let rows: Range<Int>
	}

	private static let largestChange = 32
	private static let mostRowsCopied = 30_000

	let query: SolveQuery
	let solves: [Solve]
	let sections: [Section]
	let events: [String]
	let best: Double?
	let mean: Double?
	private let scope: [Solve]
	private let eventCounts: [String: Int]
	private let total: Double
	private let timedCount: Int
	private let removal: (source: ObjectIdentifier, index: Int)?

	convenience init(
		solvesNewestFirst source: [Solve],
		query: SolveQuery,
		hiding hiddenIDs: Set<String> = [],
		replacing previous: SolveListContents? = nil,
		calendar: Calendar = .current
	) {
		let scope = hiddenIDs.isEmpty ? source : source.filter { !hiddenIDs.contains($0.id) }
		var solves = query.isFiltering ? scope.filter(query.matches) : scope
		let summary = Self.summary(solves)
		switch query.order {
		case .newest: break
		case .oldest: solves.reverse()
		case .fastest: solves = Self.sortedByTime(solves, by: <)
		case .slowest: solves = Self.sortedByTime(solves, by: >)
		}
		let sections = query.order.isByDate
			? Self.days(solves, in: 0..<solves.count, calendar: calendar) : Self.oneSection(solves)
		let isTooLarge = Self.copiesRows(query) && solves.count > Self.mostRowsCopied
		self.init(
			query: query, scope: isTooLarge ? [] : scope, solves: solves, sections: sections,
			eventCounts: Self.eventCounts(scope), best: summary.best, total: summary.total, timedCount: summary.count,
			removal: previous?.singleRemoval(in: solves)
		)
	}

	private init(
		query: SolveQuery, scope: [Solve], solves: [Solve], sections: [Section], eventCounts: [String: Int],
		best: Double, total: Double, timedCount: Int, removal: (ObjectIdentifier, Int)? = nil
	) {
		self.query = query
		self.scope = scope
		self.solves = solves
		self.eventCounts = eventCounts
		self.total = total
		self.timedCount = timedCount
		self.removal = removal
		self.best = timedCount > 0 ? best : nil
		mean = timedCount > 0 ? total / Double(timedCount) : nil
		self.sections = sections
		events = eventCounts.sorted { ($0.value, $1.key) > ($1.value, $0.key) }.map(\.key)
	}

	var isGroupedByDay: Bool { query.order.isByDate }

	var hasOneEvent: Bool { query.eventType != nil || events.count < 2 }

	func updated(with source: [Solve], calendar: Calendar = .current) -> SolveListContents? {
		let copiesRows = Self.copiesRows(query)
		if copiesRows, solves.count > Self.mostRowsCopied { return nil }
		let (prefix, suffix) = scope.sharedEnds(with: source)
		let old = scope[prefix..<scope.count - suffix]
		let new = source[prefix..<source.count - suffix]
		guard old.count + new.count <= Self.largestChange else { return nil }

		var eventCounts = eventCounts
		for solve in old { eventCounts[solve.eventType, default: 0] -= 1 }
		for solve in new { eventCounts[solve.eventType, default: 0] += 1 }

		let removed = old.filter(query.matches)
		let added = new.filter(query.matches)
		var solves = source
		var unchanged = (prefix: prefix, suffix: suffix)
		if copiesRows {
			solves = self.solves
			for solve in removed {
				let index = solves.position(of: solve, in: query.order)
				guard index < solves.count, solves[index] == solve else { return nil }
				solves.remove(at: index)
			}
			for solve in added { solves.insert(solve, at: solves.position(of: solve, in: query.order)) }
			unchanged = self.solves.sharedEnds(with: solves)
		}

		var summary = (best: best ?? .infinity, total: total, count: timedCount)
		let timedOut = removed.filter(Self.isTimed)
		if timedOut.contains(where: { $0.time <= summary.best }) {
			summary = Self.summary(solves)
		} else {
			for solve in timedOut {
				summary.total -= solve.time
				summary.count -= 1
			}
			for solve in added where Self.isTimed(solve) {
				summary.best = min(summary.best, solve.time)
				summary.total += solve.time
				summary.count += 1
			}
		}
		let sections = query.order.isByDate
			? days(in: solves, keeping: unchanged.prefix, and: unchanged.suffix, calendar: calendar)
			: Self.oneSection(solves)
		return SolveListContents(
			query: query, scope: source, solves: solves, sections: sections,
			eventCounts: eventCounts.filter { $0.value > 0 }, best: summary.best, total: summary.total,
			timedCount: summary.count, removal: singleRemoval(in: solves, unchanged: unchanged)
		)
	}

	private func singleRemoval(
		in updated: [Solve], unchanged: (prefix: Int, suffix: Int)? = nil
	) -> (ObjectIdentifier, Int)? {
		guard solves.count == updated.count + 1 else { return nil }
		let ends = unchanged ?? solves.sharedEnds(with: updated)
		guard ends.prefix + ends.suffix == updated.count else { return nil }
		return (ObjectIdentifier(self), ends.prefix)
	}

	func removedRow(since previous: SolveListContents) -> IndexPath? {
		guard let removal, removal.source == ObjectIdentifier(previous) else { return nil }
		let section = previous.section(ofRow: removal.index)
		let rows = previous.sections[section].rows
		guard sections.count == previous.sections.count - (rows.count == 1 ? 1 : 0) else { return nil }
		return IndexPath(indexes: [section, removal.index - rows.lowerBound])
	}

	private func days(in solves: [Solve], keeping prefix: Int, and suffix: Int, calendar: Calendar) -> [Section] {
		let count = self.solves.count
		let first = prefix == 0 ? 0 : section(ofRow: prefix - 1)
		let last = suffix == 0 ? sections.count - 1 : section(ofRow: count - suffix)
		let growth = solves.count - count
		let start = first < sections.count ? sections[first].rows.lowerBound : 0
		let end = (last < 0 ? 0 : sections[last].rows.upperBound) + growth
		let later = sections[(last + 1)...].map {
			Section(day: $0.day, rows: $0.rows.lowerBound + growth..<$0.rows.upperBound + growth)
		}
		return sections[..<first] + Self.days(solves, in: start..<end, calendar: calendar) + later
	}

	private func section(ofRow row: Int) -> Int {
		var low = 0
		var high = sections.count - 1
		while low < high {
			let middle = (low + high) / 2
			if sections[middle].rows.upperBound <= row { low = middle + 1 } else { high = middle }
		}
		return low
	}

	func index(of path: IndexPath) -> Int {
		sections[path.section].rows.lowerBound + path.row
	}

	func solve(at path: IndexPath) -> Solve {
		solves[index(of: path)]
	}

	func path(of solve: Solve, near index: Int, within distance: Int) -> IndexPath? {
		let end = min(solves.count, index + distance)
		let candidates = min(max(0, index - distance), end)..<end
		guard let found = candidates.first(where: { solves[$0].id == solve.id }) else { return nil }
		let section = section(ofRow: found)
		return IndexPath(indexes: [section, found - sections[section].rows.lowerBound])
	}

	private static func copiesRows(_ query: SolveQuery) -> Bool {
		query.isFiltering || query.order != .newest
	}

	private static func isTimed(_ solve: Solve) -> Bool {
		!solve.dnf && solve.time > 0
	}

	private static func summary(_ solves: [Solve]) -> (best: Double, total: Double, count: Int) {
		var best = Double.infinity
		var total = 0.0
		var count = 0
		for solve in solves where isTimed(solve) {
			best = min(best, solve.time)
			total += solve.time
			count += 1
		}
		return (best, total, count)
	}

	private static func eventCounts(_ solves: [Solve]) -> [String: Int] {
		var counts: [String: Int] = [:]
		var start = 0
		while start < solves.count {
			let event = solves[start].eventType
			var end = start + 1
			while end < solves.count, solves[end].eventType == event { end += 1 }
			counts[event, default: 0] += end - start
			start = end
		}
		return counts
	}

	private static func sortedByTime(_ solves: [Solve], by areInOrder: (Double, Double) -> Bool) -> [Solve] {
		let ranked = solves.enumerated().map { (time: $0.element.dnf ? nil : $0.element.time, index: $0.offset) }
		return ranked.sorted { first, second in
			switch (first.time, second.time) {
			case (let a?, let b?): a == b ? first.index < second.index : areInOrder(a, b)
			case (nil, nil): first.index < second.index
			case (let time, _): time != nil
			}
		}.map { solves[$0.index] }
	}

	private static func oneSection(_ solves: [Solve]) -> [Section] {
		solves.isEmpty ? [] : [Section(day: nil, rows: 0..<solves.count)]
	}

	private static func days(_ solves: [Solve], in rows: Range<Int>, calendar: Calendar) -> [Section] {
		let solves = solves[rows]
		var sections: [Section] = []
		var start = rows.lowerBound
		while start < rows.upperBound {
			guard let date = solves[start].startedAt, let day = calendar.dateInterval(of: .day, for: date) else {
				let end = solves[start...].firstIndex { $0.startedAt != nil } ?? rows.upperBound
				sections.append(Section(day: nil, rows: start..<end))
				start = end
				continue
			}
			let end = endOfDay(day, in: solves, from: start)
			sections.append(Section(day: day.start, rows: start..<end))
			start = end
		}
		return sections
	}

	private static func endOfDay(_ day: DateInterval, in solves: ArraySlice<Solve>, from start: Int) -> Int {
		func isInside(_ index: Int) -> Bool {
			guard let date = solves[index].startedAt else { return false }
			return date >= day.start && date < day.end
		}
		var step = 1
		var low = start
		while low + step < solves.endIndex, isInside(low + step) {
			low += step
			step *= 2
		}
		var high = min(low + step, solves.endIndex)
		while low + 1 < high {
			let middle = (low + high) / 2
			if isInside(middle) { low = middle } else { high = middle }
		}
		return high
	}
}

extension SolveQuery.Order {
	fileprivate func places(_ first: Solve, before second: Solve) -> Bool {
		switch self {
		case .newest: return Solve.isNewer(first, second)
		case .oldest: return Solve.isNewer(second, first)
		case .fastest, .slowest:
			switch (first.dnf ? nil : first.time, second.dnf ? nil : second.time) {
			case (let a?, let b?): return a == b ? Solve.isNewer(first, second) : (a < b) == (self == .fastest)
			case (nil, nil): return Solve.isNewer(first, second)
			case (let time, _): return time != nil
			}
		}
	}
}

extension [Solve] {
	fileprivate func position(of solve: Solve, in order: SolveQuery.Order) -> Int {
		var low = 0
		var high = count
		while low < high {
			let middle = (low + high) / 2
			if order.places(self[middle], before: solve) { low = middle + 1 } else { high = middle }
		}
		return low
	}

	fileprivate func sharedEnds(with other: [Solve]) -> (prefix: Int, suffix: Int) {
		withUnsafeBufferPointer { mine in
			other.withUnsafeBufferPointer { theirs in
				let limit = Swift.min(mine.count, theirs.count)
				var prefix = 0
				while prefix < limit, mine[prefix].isIdentical(to: theirs[prefix]) { prefix += 1 }
				var suffix = 0
				while suffix < limit - prefix,
					mine[mine.count - 1 - suffix].isIdentical(to: theirs[theirs.count - 1 - suffix])
				{
					suffix += 1
				}
				return (prefix, suffix)
			}
		}
	}
}
