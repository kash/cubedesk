import CubeDeskCore
import SwiftUI

struct GrowthHero: View {
	let report: OverviewReport
	let scrubber: Scrubber
	@Environment(\.usesTwoColumns) private var usesTwoColumns
	@Environment(\.chartBleed) private var bleed

	var body: some View {
		VStack(alignment: .leading, spacing: 0) {
			GrowthReadout(report: report, scrubber: scrubber)
			if let growth = report.growth {
				plot(growth)
					.frame(height: usesTwoColumns ? 120 : 150)
					.padding(.top, Spacing.l)
					.padding(.leading, -bleed.leading)
					.padding(.trailing, 4)
					.padding(.bottom, Spacing.l)
			}
		}
		.onChange(of: report.habits.solveCount) { scrubber.clear() }
	}

	private func plot(_ growth: GrowthData) -> some View {
		TrendLine(line: growth.shape, scrubber: scrubber) { index in
			guard growth.moments.indices.contains(index) else { return nil }
			return CGPoint(
				x: Double(index) / Double(growth.moments.count - 1),
				y: Double(growth.moments[index].solveCount) / Double(max(report.habits.solveCount, 1))
			)
		}
		.overlay {
			GeometryReader { geometry in
				Color.clear.scrubs(scrubber) { location in
					let position = location.x / max(geometry.size.width, 1) * Double(growth.moments.count - 1)
					return min(max(Int(position.rounded()), 0), growth.moments.count - 1)
				}
			}
			.padding(.trailing, -Spacing.margin)
		}
		.accessibilityHidden(true)
	}
}

private struct GrowthReadout: View {
	let report: OverviewReport
	let scrubber: Scrubber

	var body: some View {
		let moment = scrubber.index.flatMap { index in
			report.growth.flatMap { $0.moments.indices.contains(index) ? $0.moments[index] : nil }
		}
		let count = moment?.solveCount ?? report.habits.solveCount
		HeroFigure(value: CountText.number(count), name: "Solves") {
			Text(count == 1 ? "Solve" : "Solves")
			if let moment {
				Text("by \(StatsDate.day(moment.date))").foregroundStyle(Palette.text)
			} else {
				Text("\(CountText.number(report.today)) today").contentTransition(.numericText())
			}
		}
		.transaction { if scrubber.isActive { $0.animation = nil } }
		.accessibilityElement(children: .combine)
	}
}
