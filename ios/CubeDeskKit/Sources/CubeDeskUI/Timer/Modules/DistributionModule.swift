import CubeDeskCore
import SwiftUI

struct DistributionModule: View {
	private static let columns = 8

	let model: TimerModel

	var body: some View {
		let statistics = model.library.statistics(model.filter).value
		let buckets = statistics?.timeDistribution(columns: Self.columns) ?? []
		let latest = statistics?.newestSolve?.time ?? -1
		if buckets.isEmpty {
			let text = statistics == nil ? "" : "Finish a solve to see how your times spread out"
			ModulePlaceholder(model: model, text: text)
		} else {
			ModuleBars(bars: buckets.map { bar(for: $0, latest: latest) })
		}
	}

	private func bar(for bucket: TimeBucket, latest: Double) -> ModuleBars.Bar {
		let holdsLatest = latest >= bucket.low && (latest < bucket.high || bucket.index == Self.columns - 1)
		return ModuleBars.Bar(
			id: bucket.index, value: bucket.count, label: TimeFormat.string(bucket.low, decimals: 0),
			isHighlighted: holdsLatest, description: "\(bucket.label) seconds, \(CountText.solves(bucket.count))"
		)
	}
}
