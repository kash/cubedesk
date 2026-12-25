import CubeDeskCore
import SwiftUI

struct ModulePage: View {
	let model: TimerModel
	let module: DeviceSettings.TimerModule

	var body: some View {
		content
			.padding(.horizontal, TimerLayout.margin)
			.frame(maxWidth: .infinity, maxHeight: .infinity)
			.contentShape(.rect)
	}

	@ViewBuilder
	private var content: some View {
		switch module {
		case .history: HistoryModule(model: model)
		case .stats: StatsModule(model: model)
		case .scramble: ScrambleModule(model: model)
		case .lastSolve: LastSolveModule(model: model)
		case .timeDistribution: DistributionModule(model: model)
		case .consistency: ConsistencyModule(model: model)
		case .solveGraph: GraphModule(model: model)
		case .none: EmptyView()
		}
	}
}
