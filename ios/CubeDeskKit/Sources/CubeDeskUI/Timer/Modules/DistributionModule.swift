import CubeDeskCore
import SwiftUI

struct DistributionModule: View {
	let model: TimerModel
	@AppStorage("timerDistributionColumns") private var columns = 8

	var body: some View {
		let statistics = model.library.statistics(model.filter).value
		let buckets = statistics?.timeDistribution(columns: columns) ?? []
		let latest = statistics?.newestSolve?.time ?? -1
		ModuleFrame(title: "Time distribution") {
			Menu {
				Picker("Columns", selection: $columns) {
					ForEach(SolveStatistics.distributionColumnOptions, id: \.self) { Text("\($0) columns").tag($0) }
				}
			} label: {
				ModuleSymbol(systemImage: "slider.horizontal.3")
			}
			.accessibilityLabel("Number of columns")
		} content: {
			if buckets.isEmpty {
				ModulePlaceholder(model: model, text: "Finish a solve to see how your times spread out")
			} else {
				Button { model.app.tab = .stats } label: {
					ModuleBars(bars: buckets.map { bar(for: $0, latest: latest) })
				}
				.buttonStyle(.plain)
			}
		}
	}

	private func bar(for bucket: TimeBucket, latest: Double) -> ModuleBars.Bar {
		let holdsLatest = latest >= bucket.low && (latest < bucket.high || bucket.index == columns - 1)
		return ModuleBars.Bar(
			id: bucket.index, value: bucket.count, label: TimeFormat.string(bucket.low, decimals: 0),
			isHighlighted: holdsLatest, description: "\(bucket.label) seconds, \(CountText.solves(bucket.count))"
		)
	}
}
