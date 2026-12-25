public struct EventBreakdown: Sendable {
	public struct Entry: Identifiable, Hashable, Sendable {
		public let event: EventType
		public let count: Int
		public let percent: Int
		public let best: SingleStat

		public var id: String { event.id }
	}

	public let entries: [Entry]
	public let total: Int

	public var mostSolved: EventType? { entries.first?.event }

	public init(solvesNewestFirst solves: [Solve], events: [EventType]) {
		var positions: [String: Int] = [:]
		var counts: [(eventType: String, count: Int, best: Solve)] = []
		for solve in solves where solve.fromTimer && !solve.dnf && solve.time > 0 {
			if let position = positions[solve.eventType] {
				counts[position].count += 1
				if solve.time <= counts[position].best.time { counts[position].best = solve }
			} else {
				positions[solve.eventType] = counts.count
				counts.append((solve.eventType, 1, solve))
			}
		}

		let eventsByID = Dictionary(events.map { ($0.id, $0) }, uniquingKeysWith: { _, last in last })
		let known = counts.enumerated()
			.compactMap { order, entry in
				eventsByID[entry.eventType].map { (event: $0, count: entry.count, best: entry.best, order: order) }
			}
			.sorted { $0.count == $1.count ? $0.order < $1.order : $0.count > $1.count }
		let total = known.reduce(0) { $0 + $1.count }
		self.total = total
		entries = known.map { entry in
			let percent = Int((Double(entry.count) / Double(total) * 100).rounded())
			let best = SingleStat(time: entry.best.time.flooredToMilliseconds, solve: entry.best)
			return Entry(event: entry.event, count: entry.count, percent: percent, best: best)
		}
	}
}
