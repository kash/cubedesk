import CubeDeskCore
import Foundation

final class SolveListContents: Sendable {
	struct Section: Sendable {
		let day: Date?
		let rows: Range<Int>
	}

	let query: SolveQuery
	let solves: [Solve]
	let sections: [Section]
	let best: Double?
	let mean: Double?
	let hasOneEvent: Bool

	init(
		solvesNewestFirst source: [Solve],
		query: SolveQuery,
		hiding hiddenIDs: Set<String> = [],
		calendar: Calendar = .current
	) {
		var solves = source.filter { query.matches($0) && (hiddenIDs.isEmpty || !hiddenIDs.contains($0.id)) }
		(best, mean) = Self.summary(solves)
		hasOneEvent = query.eventType != nil || solves.allSatisfy { $0.eventType == solves[0].eventType }
		switch query.order {
		case .newest: break
		case .oldest: solves.reverse()
		case .fastest: solves = Self.sortedByTime(solves, by: <)
		case .slowest: solves = Self.sortedByTime(solves, by: >)
		}
		self.query = query
		self.solves = solves
		sections = query.order.isByDate
			? Self.days(solves, order: query.order, calendar: calendar)
			: solves.isEmpty ? [] : [Section(day: nil, rows: 0..<solves.count)]
	}

	var isGroupedByDay: Bool { query.order.isByDate }

	func solve(at path: IndexPath) -> Solve {
		solves[sections[path.section].rows.lowerBound + path.row]
	}

	func path(of solve: Solve, near index: Int, within distance: Int) -> IndexPath? {
		let end = min(solves.count, index + distance)
		let candidates = min(max(0, index - distance), end)..<end
		guard let found = candidates.first(where: { solves[$0].id == solve.id }) else { return nil }
		var low = 0
		var high = sections.count - 1
		while low < high {
			let middle = (low + high) / 2
			if sections[middle].rows.upperBound <= found { low = middle + 1 } else { high = middle }
		}
		return IndexPath(indexes: [low, found - sections[low].rows.lowerBound])
	}

	private static func summary(_ solves: [Solve]) -> (best: Double?, mean: Double?) {
		var best = Double.infinity
		var total = 0.0
		var count = 0
		for solve in solves where !solve.dnf && solve.time > 0 {
			best = min(best, solve.time)
			total += solve.time
			count += 1
		}
		return count > 0 ? (best, total / Double(count)) : (nil, nil)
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

	private static func days(_ solves: [Solve], order: SolveQuery.Order, calendar: Calendar) -> [Section] {
		var sections: [Section] = []
		var start = 0
		while start < solves.count {
			guard let date = solves[start].startedAt, let day = calendar.dateInterval(of: .day, for: date) else {
				let end = solves[start...].firstIndex { $0.startedAt != nil } ?? solves.count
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

	private static func endOfDay(_ day: DateInterval, in solves: [Solve], from start: Int) -> Int {
		func isInside(_ index: Int) -> Bool {
			guard let date = solves[index].startedAt else { return false }
			return date >= day.start && date < day.end
		}
		var step = 1
		var low = start
		while low + step < solves.count, isInside(low + step) {
			low += step
			step *= 2
		}
		var high = min(low + step, solves.count)
		while low + 1 < high {
			let middle = (low + high) / 2
			if isInside(middle) { low = middle } else { high = middle }
		}
		return high
	}
}
