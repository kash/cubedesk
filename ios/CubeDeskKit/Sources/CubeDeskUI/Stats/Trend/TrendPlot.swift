import SwiftUI

struct TrendPlot: View {
	let data: TrendData
	let series: StatSeries
	let scrubber: Scrubber

	var body: some View {
		ZStack {
			SinglesCloud(data: data)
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
				.padding(.trailing, -TrendScale.labelWidth)
				.dims(while: scrubber)
		}
		.overlay {
			GeometryReader { geometry in
				Color.clear.scrubs(scrubber) { location in
					data.moment(nearest: location.x / max(geometry.size.width, 1), in: series)
				}
			}
			.padding(.trailing, -TrendScale.labelWidth)
		}
	}
}

struct TrendScale: View {
	static let labelWidth: CGFloat = 40

	let ticks: [TrendData.Tick]

	var body: some View {
		GeometryReader { geometry in
			ForEach(ticks, id: \.self) { tick in
				let y = (1 - tick.y) * geometry.size.height
				Path { path in
					path.move(to: CGPoint(x: 0, y: y))
					path.addLine(to: CGPoint(x: geometry.size.width - Self.labelWidth + 4, y: y))
				}
				.stroke(Palette.line, style: StrokeStyle(lineWidth: 1, dash: [2, 5]))
				Text(tick.label)
					.font(.caption2)
					.monospacedDigit()
					.foregroundStyle(Palette.secondaryText)
					.lineLimit(1)
					.minimumScaleFactor(0.7)
					.frame(width: Self.labelWidth - 8, alignment: .trailing)
					.position(x: geometry.size.width - (Self.labelWidth - 8) / 2, y: y)
			}
		}
		.dynamicTypeSize(...DynamicTypeSize.xxLarge)
	}
}
