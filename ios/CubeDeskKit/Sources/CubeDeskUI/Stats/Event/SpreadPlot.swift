import CubeDeskCore
import SwiftUI

struct SpreadPlot: View {
	let histogram: TimeHistogram
	let stop: Int
	let onMove: (Int) -> Void

	var body: some View {
		GeometryReader { geometry in
			let columns = SpreadColumns(counts: histogram.counts)
			ZStack(alignment: .topLeading) {
				columns.fill(Palette.chart.opacity(0.35))
				columns
					.fill(Palette.chart)
					.mask(alignment: .leading) {
						Rectangle().frame(width: edge(of: histogram.stops[stop], in: geometry.size.width))
					}
			}
			.contentShape(.rect)
			.gesture(ScrubGesture(
				onMove: { onMove(nearest(to: $0.x, in: geometry.size.width)) },
				onTap: { onMove(nearest(to: $0.x, in: geometry.size.width)) },
				onEnd: {}
			))
		}
	}

	private func edge(of stop: TimeHistogram.Stop, in width: CGFloat) -> CGFloat {
		width * CGFloat(stop.column) / CGFloat(histogram.counts.count)
	}

	private func nearest(to x: CGFloat, in width: CGFloat) -> Int {
		histogram.stops.indices.min {
			abs(edge(of: histogram.stops[$0], in: width) - x) < abs(edge(of: histogram.stops[$1], in: width) - x)
		} ?? 0
	}
}

private struct SpreadColumns: Shape {
	let counts: [Int]

	func path(in rect: CGRect) -> Path {
		let slot = rect.width / CGFloat(max(counts.count, 1))
		let width = min(slot - max(1.5, slot * 0.2), 40)
		let corner = min(width * 0.3, 4)
		let highest = CGFloat(max(counts.max() ?? 1, 1))
		return Path { path in
			for (index, count) in counts.enumerated() where count > 0 {
				let height = max(rect.height * CGFloat(count) / highest, 2)
				let bar = CGRect(
					x: (CGFloat(index) + 0.5) * slot - width / 2, y: rect.height - height, width: width, height: height
				)
				path.addPath(
					UnevenRoundedRectangle(topLeadingRadius: corner, topTrailingRadius: corner).path(in: bar)
				)
			}
		}
	}
}

struct SpreadAxis: View {
	let histogram: TimeHistogram
	let stop: Int

	var body: some View {
		GeometryReader { geometry in
			let interval = max(1, (histogram.stops.count + 7) / 8)
			ForEach(Array(histogram.stops.enumerated()), id: \.element.time) { index, stop in
				if index % interval == self.stop % interval {
					Text(TimeFormat.string(stop.time, decimals: TimeScale.decimals(for: histogram.stopStep)))
						.font(.caption2)
						.monospacedDigit()
						.foregroundStyle(index == self.stop ? Palette.text : Palette.secondaryText)
						.fixedSize()
						.position(
							x: geometry.size.width * CGFloat(stop.column) / CGFloat(histogram.counts.count),
							y: geometry.size.height / 2
						)
				}
			}
		}
		.frame(height: 16)
		.dynamicTypeSize(...DynamicTypeSize.xxLarge)
	}
}
