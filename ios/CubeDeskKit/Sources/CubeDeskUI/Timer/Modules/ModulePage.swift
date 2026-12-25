import CubeDeskCore
import SwiftUI

struct ModulePage: View {
	let model: TimerModel
	let module: DeviceSettings.TimerModule

	var body: some View {
		switch module {
		case .history: HistoryModule(model: model)
		case .stats: StatsModule(model: model).padding(Spacing.l)
		case .scramble: ScrambleModule(model: model).padding(Spacing.l)
		case .lastSolve: LastSolveModule(model: model).padding(Spacing.l)
		case .timeDistribution: DistributionModule(model: model).padding(Spacing.l)
		case .consistency: ConsistencyModule(model: model).padding(Spacing.l)
		case .solveGraph: GraphModule(model: model).padding(Spacing.l)
		case .none: EmptyView()
		}
	}
}
