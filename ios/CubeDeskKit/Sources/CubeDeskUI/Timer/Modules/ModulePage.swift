import CubeDeskCore
import SwiftUI

struct ModulePage: View {
	let model: TimerModel
	let module: DeviceSettings.TimerModule

	var body: some View {
		switch module {
		case .history: HistoryModule(model: model)
		case .stats: StatsModule(model: model).padding(ModuleBox.inset)
		case .scramble: ScrambleModule(model: model).padding(ModuleBox.inset)
		case .scrambleStats: ScrambleStatsModule(model: model)
		case .lastSolve: LastSolveModule(model: model).padding(ModuleBox.inset)
		case .timeDistribution: DistributionModule(model: model).padding(ModuleBox.inset)
		case .consistency: ConsistencyModule(model: model).padding(ModuleBox.inset)
		case .solveGraph: GraphModule(model: model).padding(ModuleBox.inset)
		case .none: EmptyView()
		}
	}
}
