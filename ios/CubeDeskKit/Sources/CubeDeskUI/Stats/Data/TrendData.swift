import CubeDeskCore
import Foundation

struct TrendData: Hashable, Sendable {
	struct Moment: Hashable, Sendable {
		let solveNumber: Int
		let date: Date?
		let values: [StatSeries: Double]
	}

	struct LinePoint: Hashable, Sendable {
		let solveNumber: Int
		let time: Double
		let segment: String
	}

	private static let maximumMoments = 180
	private static let maximumSingles = 500
	private static let maximumRecordDots = 24

	let range: TrendRange
	let moments: [Moment]
	let lines: [StatSeries: [LinePoint]]
	let singles: [TrendPoint]
	let slowSingles: [TrendPoint]
	let recordSteps: [LinePoint]
	let records: [TrendPoint]
	let timeRange: ClosedRange<Double>
	let ticks: [Double]
	let tickDecimals: Int

	var series: [StatSeries] {
		StatSeries.allCases.filter { series in moments.contains { $0.values[series] != nil } }
	}

	var solveRange: ClosedRange<Int> {
		let first = moments.first?.solveNumber ?? 0
		return first...max(first + 1, moments.last?.solveNumber ?? 1)
	}

	var isDense: Bool { solveCount > 120 }

	var solveCount: Int {
		guard let first = moments.first, let last = moments.last else { return 0 }
		return last.solveNumber - first.solveNumber + 1
	}

	func nearestMoment(to solveNumber: Double) -> Int? {
		guard let first = moments.first, let last = moments.last else { return nil }
		let span = Double(max(1, last.solveNumber - first.solveNumber))
		let position = (solveNumber - Double(first.solveNumber)) / span * Double(moments.count - 1)
		return min(max(Int(position.rounded()), 0), moments.count - 1)
	}

	init?(_ range: TrendRange, statistics: SolveStatistics, now: Date, calendar: Calendar) {
		guard let count = range.solveCount(in: statistics, now: now, calendar: calendar) else { return nil }
		let samples = statistics.sampledSolves(last: count, maximumPoints: Self.maximumMoments)
		let completed = statistics.sampledSolves(last: count, maximumPoints: Self.maximumSingles).filter { $0.time > 0 }
		guard completed.count > 1 else { return nil }

		var values = samples.map { [StatSeries.single: $0.time] }
		var lines: [StatSeries: [LinePoint]] = [:]
		for series in StatSeries.allCases {
			guard let averageCount = series.averageCount else { continue }
			let averages = statistics.averages(of: averageCount, endingAt: samples)
			var line: [LinePoint] = []
			var gaps = 0
			for (index, average) in averages.enumerated() {
				guard let average else { continue }
				values[index][series] = average
				if average > 0 {
					let segment = "\(series.name) \(gaps)"
					line.append(LinePoint(solveNumber: samples[index].solveNumber, time: average, segment: segment))
				} else {
					gaps += 1
				}
			}
			if line.count > 1 { lines[series] = line }
		}

		let first = samples[0].solveNumber
		let last = samples[samples.count - 1].solveNumber
		let records = statistics.singleRecords.filter { $0.solveNumber <= last }
		let recent = records.filter { $0.solveNumber >= first }
		let step = { (solveNumber: Int, time: Double) in
			LinePoint(solveNumber: solveNumber, time: time, segment: "PB")
		}
		var steps = recent.map { step($0.solveNumber, $0.time) }
		if let standing = records.last(where: { $0.solveNumber < first }) {
			steps.insert(step(first, standing.time), at: 0)
		}
		if let best = steps.last, best.solveNumber < last {
			steps.append(step(last, best.time))
		}

		let sorted = completed.map(\.time).sorted()
		let quarter = { (part: Int) in sorted[(sorted.count - 1) * part / 4] }
		let limit = max(quarter(3) + 3 * (quarter(3) - quarter(1)), quarter(3) * 1.1)
		let highest = min(sorted[sorted.count - 1], limit)
		let lowest = min(sorted[0], steps.map(\.time).min() ?? sorted[0])
		let padding = max((highest - lowest) * 0.08, highest * 0.01, 0.01)
		let top = highest + padding

		self.range = range
		self.lines = lines
		self.records = recent.count > Self.maximumRecordDots ? recent.suffix(1) : recent
		recordSteps = steps
		moments = zip(samples, values).map { Moment(solveNumber: $0.solveNumber, date: $0.date, values: $1) }
		singles = completed.filter { $0.time <= top }
		slowSingles = completed.filter { $0.time > top }.map {
			TrendPoint(solveNumber: $0.solveNumber, time: top, date: $0.date)
		}
		timeRange = max(0, lowest - padding)...top
		ticks = TimeScale.ticks(from: timeRange.lowerBound, to: top, maximumCount: 4)
		tickDecimals = TimeScale.decimals(for: TimeScale.step(for: top - timeRange.lowerBound, maximumCount: 4))
	}
}
