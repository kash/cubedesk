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
		HeroFigure(value: TimeFormat.string(time), isWide: data.timeRange.upperBound >= 60) {
			ZStack(alignment: .leading) {
				ChoiceMenu(
					title: "Line", options: data.series, selection: Binding { series } set: { onSelect($0) }, name: \.title
				)
				.opacity(moment == nil ? 1 : 0)
				if let moment { Text("Solve \(CountText.number(moment.solveNumber))").foregroundStyle(Palette.text) }
			}
			ZStack(alignment: .leading) {
				change.opacity(moment == nil ? 1 : 0)
				if let date = moment?.date { Text(StatsDate.moment(date)) }
			}
		}
		.transaction { if scrubber.isActive { $0.animation = nil } }
	}

	@ViewBuilder private var change: some View {
		if let change = data.lines[series]?.change {
			let amount = TimeFormat.string(abs(change))
			Text(change < -0.005 ? "\(amount) faster" : change > 0.005 ? "\(amount) slower" : "No change")
				.fontWeight(.semibold)
				.foregroundStyle(change < -0.005 ? Palette.green : Palette.secondaryText)
				.contentTransition(.numericText())
		} else {
			Text(" ")
		}
	}
}
