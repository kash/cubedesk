import Foundation

struct AverageScale: Hashable {
	private let low: Double
	private let high: Double

	init(_ records: [StatRecord], comparing moment: StatRecord.Moment) {
		let averages = records.dropFirst()
		let best = records.compactMap(\.best).min() ?? 0
		let slowest = averages.compactMap { $0.time(moment) }.max() ?? 0
		let single = records.first?.time(moment) ?? 0
		let limit = slowest > 0 ? slowest + (slowest - best) * 0.5 : single
		low = best
		high = max(min(max(single, slowest), limit), best + 0.01)
	}

	func position(of time: Double) -> Double {
		min(max((time - low) / (high - low), 0), 1)
	}
}
