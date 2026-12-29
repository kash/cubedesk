import CubeDeskCore
import SwiftUI

struct TrendReadout: View {
	let data: TrendData
	let series: StatSeries
	let scrubber: Scrubber
	let onSelect: (StatSeries) -> Void

	private var moment: TrendData.Moment? {
		scrubber.index.flatMap { data.moments.indices.contains($0) ? data.moments[$0] : nil }
	}

	var body: some View {
		let moment = moment
		let time = (moment ?? data.moments.last)?.times[series]
		HeroFigure(value: TimeFormat.string(time), name: series.title) {
			ZStack(alignment: .leading) {
				HStack(spacing: Spacing.m) {
					ChoiceMenu(
						title: "Line", options: data.series, selection: Binding { series } set: { onSelect($0) }, name: \.title
					)
					change
				}
				.opacity(moment == nil ? 1 : 0)
				if let moment {
					HStack(spacing: Spacing.m) {
						Text("Solve \(CountText.number(moment.solveNumber))").foregroundStyle(Palette.text)
						if let date = moment.date { Text(StatsDate.moment(date)) }
					}
				}
			}
		}
		.transaction { if scrubber.isActive { $0.animation = nil } }
	}

	@ViewBuilder private var change: some View {
		let change = data.lines[series]?.change ?? 0
		let amount = TimeFormat.string(abs(change))
		if amount != TimeFormat.string(0) {
			Text(change < 0 ? "\(amount) faster" : "\(amount) slower")
				.foregroundStyle(change < 0 ? Palette.green : Palette.secondaryText)
				.contentTransition(.numericText())
		}
	}
}
