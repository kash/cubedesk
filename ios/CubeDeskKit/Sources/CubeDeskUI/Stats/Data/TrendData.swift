import CubeDeskCore
import Foundation

struct TrendData: Sendable {
	struct Moment: Sendable {
		let solveNumber: Int
		let date: Date?
		let x: Double
		var times: [StatSeries: Double] = [:]
	}

	struct Line: Sendable {
		let shape: LineVector
		let firstMoment: Int
		let span: Double
		let change: Double?
	}

	struct Tick: Hashable, Sendable {
		let y: Double
		let label: String
	}

	private static let maximumMoments = 180
	private static let maximumSingles = 500
	private static let maximumRecords = 40
	private static let fewSolves = 30

	let range: TrendRange
	let solveCount: Int
	let moments: [Moment]
	private(set) var lines: [StatSeries: Line]
	private(set) var singles: [CGPoint]
	private(set) var records: [CGPoint]
	private(set) var ticks: [Tick]
	let timeRange: ClosedRange<Double>

	var isSparse: Bool { solveCount <= Self.fewSolves }

	var dotSize: Double { isSparse ? 5 : solveCount <= 120 ? 3.5 : 2.4 }

	var series: [StatSeries] { StatSeries.allCases.filter { lines[$0] != nil } }

	func y(of time: Double) -> Double {
		let clipped = min(max(time, timeRange.lowerBound), timeRange.upperBound)
		return (clipped - timeRange.lowerBound) / (timeRange.upperBound - timeRange.lowerBound)
	}

	func moment(nearest x: Double, in series: StatSeries) -> Int {
		let nearest = Int((x * Double(moments.count - 1)).rounded())
		return min(max(nearest, lines[series]?.firstMoment ?? 0), moments.count - 1)
	}

	init?(_ range: TrendRange, statistics: SolveStatistics, now: Date, calendar: Calendar) {
		guard let count = range.solveCount(in: statistics, now: now, calendar: calendar) else { return nil }
		let samples = statistics.sampledSolves(last: count, maximumPoints: Self.maximumMoments)
		let completed = statistics.sampledSolves(last: count, maximumPoints: Self.maximumSingles).filter { $0.time > 0 }
		guard completed.count > 1, let first = samples.first?.solveNumber, let last = samples.last?.solveNumber else {
			return nil
		}
		let x = { (solveNumber: Int) in Double(solveNumber - first) / Double(max(last - first, 1)) }
		let records = statistics.singleRecords
		let recent = records.filter { $0.solveNumber >= first }

		let sorted = completed.map(\.time).sorted()
		let quarter = { (part: Int) in sorted[(sorted.count - 1) * part / 4] }
		let limit = max(quarter(3) + 3 * (quarter(3) - quarter(1)), quarter(3) * 1.1)
		let highest = min(sorted[sorted.count - 1], limit)
		let lowest = min(sorted[0], records.last?.time ?? sorted[0])
		let padding = max((highest - lowest) * 0.04, highest * 0.01, 0.01)
		timeRange = max(0, lowest - padding)...highest + padding

		var moments = samples.map { Moment(solveNumber: $0.solveNumber, date: $0.date, x: x($0.solveNumber)) }
		var standing = 0
		for index in moments.indices {
			while standing < records.count, records[standing].solveNumber <= moments[index].solveNumber { standing += 1 }
			if standing > 0 { moments[index].times[.single] = records[standing - 1].time }
		}
		for series in StatSeries.allCases {
			guard let averageCount = series.averageCount else { continue }
			for (index, average) in statistics.averages(of: averageCount, endingAt: samples).enumerated() {
				moments[index].times[series] = average
			}
		}

		self.range = range
		self.moments = moments
		solveCount = count
		lines = [:]
		singles = []
		self.records = []
		ticks = []

		let scale = self
		lines = Dictionary(uniqueKeysWithValues: StatSeries.allCases.compactMap { series in
			let known = moments.indices.filter { (moments[$0].times[series] ?? 0) > 0 }
			guard known.count > 1, let start = known.first, let end = known.last else { return nil }
			let points = known.map { CGPoint(x: moments[$0].x, y: scale.y(of: moments[$0].times[series] ?? 0)) }
			let isFinished = (moments.last?.times[series] ?? 0) > 0
			let change = (moments[end].times[series] ?? 0) - (moments[start].times[series] ?? 0)
			let line = Line(
				shape: LineVector(points: points), firstMoment: start, span: 1 - moments[start].x,
				change: isFinished ? change : nil
			)
			return (series, line)
		})
		let point = { (solve: TrendPoint) in CGPoint(x: x(solve.solveNumber), y: scale.y(of: solve.time)) }
		singles = completed.map(point)
		self.records = recent.suffix(Self.maximumRecords).map(point)

		let times = TimeScale.ticks(from: timeRange.lowerBound, to: timeRange.upperBound, maximumCount: 4)
		let decimals = TimeScale.decimals(
			for: TimeScale.step(for: timeRange.upperBound - timeRange.lowerBound, maximumCount: 4)
		)
		ticks = times.map { Tick(y: scale.y(of: $0), label: TimeFormat.string($0, decimals: decimals)) }
	}
}
