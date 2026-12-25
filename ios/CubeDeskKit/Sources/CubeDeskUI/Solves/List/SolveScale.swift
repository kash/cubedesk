import CubeDeskCore
import Foundation

struct SolveScale: Sendable {
	private struct Band {
		private static let narrowest = 0.3
		private static let fence = 1.75

		var low = 0.0
		var high = 0.0

		init(_ values: [Double]) {
			let sorted = values.sorted()
			if let first = sorted.first, let last = sorted.last {
				let lower = sorted[sorted.count / 4]
				let upper = sorted[sorted.count * 3 / 4]
				low = max(first, lower - (upper - lower) * Self.fence)
				high = min(last, upper + (upper - lower) * Self.fence)
			}
			let missing = max(0, Self.narrowest - (high - low)) / 2
			low -= missing
			high += missing
		}

		func share(_ value: Double) -> Double {
			min(1, max(0, (value - low) / (high - low)))
		}
	}

	private static let recentCount = 200
	private static let averageCount = 100
	private static let recentWeight = 0.6

	let references: [String: Double]
	let averageOf100: Double?
	let longestTime: Double
	private let recent: Band
	private let overall: Band

	init(_ solves: [Solve]) {
		var totals: [String: (time: Double, count: Int)] = [:]
		var event = ""
		var total = (time: 0.0, count: 0)
		for solve in solves where !solve.dnf && solve.time > 0 {
			if solve.eventType != event {
				if total.count > 0 { totals[event] = total }
				event = solve.eventType
				total = totals[event] ?? (0, 0)
			}
			if total.count == Self.averageCount { continue }
			total.time += solve.time
			total.count += 1
		}
		if total.count > 0 { totals[event] = total }

		var references = totals.mapValues { $0.time / Double($0.count) }
		averageOf100 = references.count == 1 ? Self.averageOf100(solves) : nil
		if let averageOf100, let only = references.first?.key { references[only] = averageOf100 }
		self.references = references

		var logs: [Double] = []
		logs.reserveCapacity(solves.count)
		event = ""
		var base = 0.0
		var slowest = 0.0
		for solve in solves where !solve.dnf && solve.time > 0 {
			if solve.eventType != event {
				event = solve.eventType
				let reference = references[event] ?? 1
				base = log(reference)
				slowest = max(slowest, reference)
			}
			logs.append(log(solve.time) - base)
		}
		recent = Band(Array(logs.prefix(Self.recentCount)))
		overall = Band(logs)
		longestTime = slowest * exp(overall.high)
	}

	func position(of solve: Solve) -> Double? {
		guard !solve.dnf, solve.time > 0, let reference = references[solve.eventType] else { return nil }
		return position(log(solve.time / reference))
	}

	var referencePosition: Double? {
		references.isEmpty ? nil : position(0)
	}

	private func position(_ value: Double) -> Double {
		Self.recentWeight * recent.share(value) + (1 - Self.recentWeight) * overall.share(value)
	}

	private static func averageOf100(_ solves: [Solve]) -> Double? {
		guard solves.count >= averageCount else { return nil }
		let statistics = SolveStatistics(
			solvesNewestFirst: Array(solves.prefix(averageCount)), filter: SolveFilter(), averageCounts: [averageCount]
		)
		return statistics.currentAverage(of: averageCount).flatMap { $0.time > 0 ? $0.time : nil }
	}
}
