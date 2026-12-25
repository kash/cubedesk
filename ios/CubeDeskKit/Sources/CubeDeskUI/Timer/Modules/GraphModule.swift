import CubeDeskCore
import CubeDeskData
import SwiftUI

struct GraphModule: View {
	private struct Key: Equatable {
		let filter: SolveFilter
		let revision: Int
		let isLoaded: Bool
	}

	let model: TimerModel
	@State private var points: [TrendPoint] = []
	@State private var isReady = false

	var body: some View {
		ModuleFrame(title: "Time graph", detail: points.isEmpty ? nil : "All times") {
			if points.count > 1 {
				Button { model.app.tab = .stats } label: { graph }
					.buttonStyle(.plain)
			} else if isReady {
				ModulePlaceholder(model: model, text: "Two solves make a graph")
			} else {
				ModulePlaceholder(model: model, text: "")
			}
		}
		.task(id: key) { await reload() }
	}

	private var key: Key {
		let live = model.library.statistics(model.filter)
		return Key(filter: model.filter, revision: model.library.revision(model.filter), isLoaded: live.value != nil)
	}

	private func reload() async {
		if isReady { try? await Task.sleep(for: .milliseconds(350)) }
		guard !Task.isCancelled, let statistics = model.library.statistics(model.filter).value else { return }
		let trend = await Self.trend(of: statistics)
		guard !Task.isCancelled else { return }
		points = trend
		isReady = true
	}

	private nonisolated static func trend(of statistics: SolveStatistics) async -> [TrendPoint] {
		statistics.trend()
	}

	private var graph: some View {
		let times = points.map(\.time)
		let low = times.min() ?? 0
		let high = times.max() ?? 1
		return HStack(spacing: Spacing.m) {
			TrendLine(times: times, low: low, high: high)
			VStack(alignment: .trailing) {
				label(high)
				Spacer()
				label(low)
			}
			.fixedSize(horizontal: true, vertical: false)
		}
		.padding(.vertical, Spacing.s)
		.contentShape(.rect)
		.accessibilityElement(children: .ignore)
		.accessibilityLabel("Time graph, from \(TimeFormat.string(high)) to \(TimeFormat.string(low))")
	}

	private func label(_ time: Double) -> some View {
		Text(TimeFormat.string(time, decimals: 1))
			.font(.caption)
			.monospacedDigit()
			.foregroundStyle(Palette.tertiaryText)
	}
}
