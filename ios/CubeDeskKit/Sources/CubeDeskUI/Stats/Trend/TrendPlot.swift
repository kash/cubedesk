import SwiftUI

struct TrendPlot: View {
	let data: TrendData
	let series: StatSeries
	let scrubber: Scrubber
	@Environment(\.chartBleed) private var bleed

	var body: some View {
		ZStack {
			ZStack {
				SinglesCloud(data: data)
				RecordMarks(data: data)
			}
			.dims(while: scrubber)
			.id(data.range)
			.transition(.opacity)
			if let line = data.lines[series] {
				TrendLine(line: line.shape, scrubber: scrubber) { index in
					guard data.moments.indices.contains(index) else { return nil }
					let moment = data.moments[index]
					let time = moment.times[series] ?? 0
					return CGPoint(x: moment.x, y: time > 0 ? data.y(of: time) : 1)
				}
			}
		}
		.background {
			TrendScale(ticks: data.ticks)
				.padding(.leading, data.isSparse ? -4 : bleed.leading)
				.dims(while: scrubber)
		}
		.overlay {
			GeometryReader { geometry in
				Color.clear.scrubs(scrubber) { location in
					data.moment(nearest: location.x / max(geometry.size.width, 1), in: series)
				}
			}
			.padding(.trailing, -Spacing.margin)
		}
	}
}

private struct TrendScale: View {
	let ticks: [TrendData.Tick]

	var body: some View {
		GeometryReader { geometry in
			ForEach(ticks, id: \.self) { tick in
				Text(tick.label)
					.font(Numerals.font(size: 13))
					.foregroundStyle(Palette.tertiaryText)
					.frame(width: 60, alignment: .leading)
					.position(x: 30, y: (1 - tick.y) * geometry.size.height)
			}
		}
	}
}
