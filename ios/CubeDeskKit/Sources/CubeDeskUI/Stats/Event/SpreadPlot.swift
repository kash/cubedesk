import CubeDeskCore
import SwiftUI

struct SpreadPlot: View {
	let histogram: TimeHistogram
	let average: Double?
	let stop: Int
	let onMove: (Int) -> Void

	var body: some View {
		GeometryReader { geometry in
			ZStack(alignment: .topLeading) {
				columns.fill(Palette.white.opacity(0.22))
				columns.fill(Palette.white)
					.mask(alignment: .leading) {
						Rectangle().frame(width: edge(of: histogram.stops[stop], in: geometry.size.width))
					}
				if let average {
					AverageMarker(time: average)
						.position(
							x: histogram.position(of: average) / Double(histogram.counts.count) * geometry.size.width, y: 12
						)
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

	private var columns: some Shape {
		SpreadColumns(counts: histogram.counts, headroom: average == nil ? 0 : AverageMarker.height)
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
	let headroom: CGFloat

	func path(in rect: CGRect) -> Path {
		let slot = rect.width / CGFloat(max(counts.count, 1))
		let width = max(slot * 0.55, 1.5)
		let highest = CGFloat(max(counts.max() ?? 1, 1))
		return Path { path in
			for (index, count) in counts.enumerated() where count > 0 {
				let height = max((rect.height - headroom) * CGFloat(count) / highest, width)
				path.addRoundedRect(
					in: CGRect(
						x: (CGFloat(index) + 0.5) * slot - width / 2, y: rect.height - height, width: width, height: height
					),
					cornerSize: CGSize(width: width / 2, height: width / 2)
				)
			}
		}
	}
}

private struct AverageMarker: View {
	static let height: CGFloat = 30

	let time: Double

	var body: some View {
		VStack(spacing: 3) {
			HStack(alignment: .firstTextBaseline, spacing: 4) {
				Text("Now").font(.system(size: 13, weight: .medium))
				Text(TimeFormat.string(time)).font(Numerals.font(size: 16))
			}
			.fixedSize()
			Circle().frame(width: 5, height: 5)
		}
		.foregroundStyle(Palette.secondaryText)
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
						.font(Numerals.font(size: 15))
						.foregroundStyle(index == self.stop ? Palette.text : Palette.tertiaryText)
						.position(
							x: geometry.size.width * CGFloat(stop.column) / CGFloat(histogram.counts.count),
							y: geometry.size.height / 2
						)
				}
			}
		}
		.frame(height: 18)
	}
}
