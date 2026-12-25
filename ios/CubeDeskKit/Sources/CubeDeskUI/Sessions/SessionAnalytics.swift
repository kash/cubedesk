import CubeDeskCore
import CubeDeskData
import SwiftUI

struct SessionAnalytics: View {
	private struct ChartKey: Equatable {
		let filter: SolveFilter
		let columns: Int
		let solveCount: Int?
		let totalTime: Double?
		let dnfCount: Int?
	}

	private enum Sheet: Identifiable {
		case solve(String)
		case average(AverageStat, [Solve])

		var id: String {
			switch self {
			case .solve(let id): id
			case .average: "average"
			}
		}
	}

	let filter: SolveFilter
	@Environment(AppModel.self) private var model
	@Environment(\.dynamicTypeSize) private var typeSize
	@Environment(\.verticalSizeClass) private var verticalSizeClass
	@State private var trend: [TrendPoint] = []
	@State private var buckets: [TimeBucket] = []
	@State private var columns = 6
	@State private var sheet: Sheet?

	var body: some View {
		let statistics = model.library.statistics(filter).value
		VStack(alignment: .leading, spacing: Spacing.xl) {
			summary(statistics)
			if !trend.isEmpty {
				let layout = verticalSizeClass == .compact
					? AnyLayout(HStackLayout(alignment: .top, spacing: Spacing.xl))
					: AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.xl))
				layout {
					TrendChart(points: trend, decimals: decimals)
					DistributionChart(buckets: buckets, columns: $columns)
				}
			}
		}
		.onChange(of: key(statistics), initial: true) {
			guard let statistics else { return }
			trend = statistics.trend()
			buckets = statistics.sessionDistribution(columns: columns)
		}
		.sheet(item: $sheet) { sheet in
			switch sheet {
			case .solve(let id): SolveDetailSheet(solveID: id)
			case .average(let average, let solves):
				AverageDetailSheet(title: "Current average of 5", time: average.time, solves: solves)
			}
		}
	}

	private func summary(_ statistics: SolveStatistics?) -> some View {
		let layout = Array(
			repeating: GridItem(.flexible(), spacing: Spacing.m, alignment: .leading),
			count: typeSize.isAccessibilitySize ? 1 : verticalSizeClass == .compact ? 4 : 2
		)
		let best = statistics?.bestSingle
		let average = statistics?.currentAverage(of: 5)
		return LazyVGrid(columns: layout, alignment: .leading, spacing: Spacing.l) {
			Figure(label: "Solves", value: CountText.number(statistics?.solveCount ?? 0), font: font)
			Button {
				if let best { sheet = .solve(best.solve.id) }
			} label: {
				Figure(label: "Best", value: TimeFormat.string(best?.time, decimals: decimals), font: font)
			}
			.disabled(best == nil)
			Button {
				if let average, let statistics { sheet = .average(average, statistics.solves(in: average)) }
			} label: {
				Figure(label: "Current ao5", value: TimeFormat.string(average?.time, decimals: decimals), font: font)
			}
			.disabled(average == nil)
			Figure(
				label: "Time spent", value: TimeFormat.duration(statistics?.totalTime ?? 0, decimals: 0), font: font
			)
		}
		.buttonStyle(.plain)
	}

	private func key(_ statistics: SolveStatistics?) -> ChartKey {
		ChartKey(
			filter: filter, columns: columns, solveCount: statistics?.solveCount, totalTime: statistics?.totalTime,
			dnfCount: statistics?.dnfCount
		)
	}

	private var decimals: Int { model.settings.timerDecimalPoints }

	private var font: TimerFont { TimerFont(family: model.settings.device.timerFont) }
}
