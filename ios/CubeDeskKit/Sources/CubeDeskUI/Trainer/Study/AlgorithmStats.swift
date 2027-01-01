import CubeDeskCore
import CubeDeskData
import SwiftUI

struct AlgorithmStats: View {
	let item: TrainerCase
	@Environment(AppModel.self) private var model
	@State private var report: Report?
	@State private var history = false

	private var filter: SolveFilter { .trainer(caseID: item.id) }

	var body: some View {
		let count = model.library.count(filter)
		VStack(alignment: .leading, spacing: Spacing.l) {
			if count == 0 {
				Label("No solves yet", systemImage: "chart.xyaxis.line").font(.headline)
				Text("Drill this case to see your times and solve history here.")
					.font(.subheadline).foregroundStyle(Palette.secondaryText)
			} else {
				Text("Solve times").font(.headline)
				if let report {
					HStack(spacing: Spacing.s) {
						figure("Best", report.best)
						figure("Median", report.median)
						figure("Mean", report.mean)
					}
					if let line = report.line {
						TrendLineShape(line: line, part: .line)
							.stroke(Palette.chart, style: StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round))
							.frame(height: 96)
							.accessibilityLabel("Solve times, oldest to newest")
					}
				} else {
					Text("Complete a solve to see your times here.")
						.font(.subheadline).foregroundStyle(Palette.secondaryText)
				}
				Hairline()
				Button { history = true } label: {
					HStack {
						Text("History").font(.headline)
						Spacer()
						Text(CountText.solves(count)).foregroundStyle(Palette.secondaryText)
						Image(systemName: "chevron.right").font(.footnote)
					}
					.contentShape(.rect)
				}
				.buttonStyle(PressFadeStyle())
			}
		}
		.frame(maxWidth: .infinity, alignment: .leading)
		.padding(Spacing.l)
		.panel()
		.task(id: model.library.revision(filter)) {
			let solves = model.library.solves(filter)
			let updated = await Task.detached(priority: .userInitiated) { Report(solves) }.value
			if !Task.isCancelled { report = updated }
		}
		.sheet(isPresented: $history) {
			PracticeHistory(title: item.title, filter: filter)
		}
	}

	private func figure(_ label: String, _ time: Double) -> some View {
		VStack(spacing: Spacing.xs) {
			Text(label).font(.footnote).foregroundStyle(Palette.secondaryText)
			Text(TimeFormat.string(time, decimals: model.settings.timerDecimalPoints))
				.numerals(20, relativeTo: .headline)
				.lineLimit(1).minimumScaleFactor(0.6)
		}
		.frame(maxWidth: .infinity)
		.accessibilityElement(children: .combine)
	}

	private struct Report: Sendable {
		let best: Double
		let median: Double
		let mean: Double
		let line: LineVector?

		nonisolated init?(_ solves: [Solve]) {
			let times = solves.reversed().compactMap { !$0.dnf && $0.time > 0 ? $0.time : nil }
			let sorted = times.sorted()
			guard let low = sorted.first, let high = sorted.last else { return nil }
			best = low
			median = (sorted[(sorted.count - 1) / 2] + sorted[sorted.count / 2]) / 2
			mean = times.reduce(0, +) / Double(times.count)
			line = times.count > 1 ? LineVector(points: times.enumerated().map { index, time in
				CGPoint(x: Double(index) / Double(times.count - 1), y: high > low ? (time - low) / (high - low) : 0.5)
			}) : nil
		}
	}
}
