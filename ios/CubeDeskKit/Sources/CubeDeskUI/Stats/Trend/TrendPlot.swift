import Charts
import CubeDeskCore
import SwiftUI

struct TrendPlot: View {
	let data: TrendData
	let hidden: Set<StatSeries>
	let scrubber: Scrubber

	private var showsSingles: Bool { !hidden.contains(.single) }

	var body: some View {
		Chart {
			if showsSingles {
				PointPlot(data.slowSingles, x: .value("Solve", \.solveNumber), y: .value("Time", \.time))
					.symbol(.triangle)
					.symbolSize(28)
					.foregroundStyle(StatSeries.single.color.opacity(0.4))
			}
			ForEach(lines) { series in
				LinePlot(
					data.lines[series] ?? [],
					x: .value("Solve", \.solveNumber),
					y: .value("Time", \.time),
					series: .value("Average", \.segment)
				)
				.foregroundStyle(series.color.opacity(series == .ao5 && data.isDense ? 0.6 : 1))
				.lineStyle(StrokeStyle(lineWidth: series.lineWidth, lineCap: .round, lineJoin: .round))
			}
			if showsSingles {
				LinePlot(
					data.recordSteps,
					x: .value("Solve", \.solveNumber),
					y: .value("Time", \.time),
					series: .value("Average", \.segment)
				)
				.interpolationMethod(.stepEnd)
				.foregroundStyle(StatSeries.single.color.opacity(0.75))
				.lineStyle(StrokeStyle(lineWidth: 1, dash: [3, 3]))
				PointPlot(data.records, x: .value("Solve", \.solveNumber), y: .value("Time", \.time))
					.symbolSize(34)
					.foregroundStyle(StatSeries.single.color)
			}
		}
		.chartXScale(domain: data.solveRange, range: .plotDimension(startPadding: 6, endPadding: 6))
		.chartYScale(domain: data.timeRange)
		.chartXAxis(.hidden)
		.chartYAxis {
			if showsSingles, let best = data.recordSteps.last?.time {
				AxisMarks(position: .trailing, values: [best]) { _ in
					AxisValueLabel {
						Text("PB")
							.font(.caption2.weight(.semibold))
							.foregroundStyle(Palette.secondaryText)
					}
				}
			}
			AxisMarks(position: .trailing, values: ticks) { value in
				AxisGridLine(stroke: StrokeStyle(lineWidth: 0.5)).foregroundStyle(Palette.line)
				AxisValueLabel {
					if let time = value.as(Double.self) {
						Text(TimeFormat.string(time, decimals: data.tickDecimals))
							.font(.caption2.monospacedDigit())
							.foregroundStyle(Palette.tertiaryText)
					}
				}
			}
		}
		.chartLegend(.hidden)
		.chartPlotStyle { $0.clipped() }
		.chartBackground { proxy in
			GeometryReader { geometry in
				if showsSingles, let anchor = proxy.plotFrame {
					let frame = geometry[anchor]
					SinglesCloud(data: data, proxy: proxy)
						.frame(width: frame.width, height: frame.height)
						.offset(x: frame.minX, y: frame.minY)
				}
			}
		}
		.chartOverlay { proxy in
			GeometryReader { geometry in
				if let anchor = proxy.plotFrame {
					let frame = geometry[anchor]
					TrendCursor(data: data, hidden: hidden, scrubber: scrubber, proxy: proxy)
						.frame(width: frame.width, height: frame.height)
						.scrubs(scrubber) { location in
							proxy.value(atX: location.x, as: Double.self).flatMap(data.nearestMoment)
						}
						.offset(x: frame.minX, y: frame.minY)
				}
			}
		}
	}

	private var ticks: [Double] {
		guard showsSingles, let best = data.recordSteps.last?.time else { return data.ticks }
		let clearance = (data.timeRange.upperBound - data.timeRange.lowerBound) * 0.06
		return data.ticks.filter { abs($0 - best) > clearance }
	}

	private var lines: [StatSeries] {
		[.ao5, .ao12, .ao100].filter { !hidden.contains($0) && data.lines[$0] != nil }
	}
}
