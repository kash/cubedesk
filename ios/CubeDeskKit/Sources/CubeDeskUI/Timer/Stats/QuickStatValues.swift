import CubeDeskCore
import CubeDeskData

@MainActor
struct QuickStatValues {
	let model: TimerModel

	func value(of block: QuickStatBlock) -> QuickStatBlock.Value? {
		statistics(for: block).value.flatMap(block.value)
	}

	func text(for block: QuickStatBlock) -> String {
		TimeFormat.string(value(of: block)?.time, decimals: model.decimals)
	}

	func open(_ block: QuickStatBlock) {
		switch value(of: block) {
		case .single(let stat):
			model.sheet = .solve(stat.solve.id)
		case .average(let stat):
			let solves = statistics(for: block).value?.solves(in: stat) ?? []
			let title = block.description(eventName: model.event.name)
			model.sheet = .average(title: title.prefix(1).uppercased() + title.dropFirst(), time: stat.time, solves: solves)
		case nil:
			break
		}
	}

	private func statistics(for block: QuickStatBlock) -> LiveStatistics {
		let filter = SolveFilter(
			eventType: model.settings.eventType, sessionID: block.session ? model.settings.sessionID : nil
		)
		let counts = Set(model.settings.quickStatBlocks.map(\.averageCount).filter { $0 >= 3 })
		return model.library.statistics(filter, averages: counts)
	}
}
