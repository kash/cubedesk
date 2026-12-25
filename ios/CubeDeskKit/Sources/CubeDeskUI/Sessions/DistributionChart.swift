import Charts
import CubeDeskCore
import SwiftUI

struct DistributionChart: View {
	let buckets: [TimeBucket]
	@Binding var columns: Int

	var body: some View {
		VStack(alignment: .leading, spacing: Spacing.s) {
			ViewThatFits(in: .horizontal) {
				HStack(alignment: .firstTextBaseline) {
					title
					Spacer()
					columnMenu
				}
				VStack(alignment: .leading, spacing: 0) {
					title
					columnMenu
				}
			}
			Chart(buckets) { bucket in
				BarMark(
					x: .value("Time", String(bucket.index)), y: .value("Solves", bucket.count), width: .ratio(0.76)
				)
				.foregroundStyle(Palette.white)
				.cornerRadius(4)
				.annotation(position: .top, spacing: 4) {
					if bucket.count > 0 {
						Text(CountText.number(bucket.count))
							.font(.caption2.monospacedDigit())
							.foregroundStyle(Palette.secondaryText)
					}
				}
				.accessibilityLabel(bucket.label)
				.accessibilityValue(CountText.solves(bucket.count))
			}
			.chartYAxis(.hidden)
			.chartXAxis {
				AxisMarks { value in
					AxisValueLabel(collisionResolution: .disabled) {
						if let label = label(at: value) { Text(label).foregroundStyle(Palette.tertiaryText) }
					}
				}
			}
			.frame(height: 170)
			.dynamicTypeSize(...DynamicTypeSize.xxLarge)
		}
	}

	private var title: some View {
		Text("Time distribution").font(.headline).accessibilityAddTraits(.isHeader)
	}

	private var columnMenu: some View {
		Menu {
			Picker("Columns", selection: $columns) {
				ForEach(SolveStatistics.distributionColumnOptions, id: \.self) { Text("\($0) columns") }
			}
		} label: {
			HStack(spacing: Spacing.xs) {
				Text("\(columns) columns").lineLimit(1)
				Image(systemName: "chevron.up.chevron.down").font(.caption2.weight(.semibold))
			}
			.font(.subheadline)
			.foregroundStyle(Palette.secondaryText)
			.frame(minHeight: ControlHeight.compact)
			.contentShape(.rect)
		}
	}

	private func label(at value: AxisValue) -> String? {
		guard let index = value.as(String.self).flatMap({ Int($0) }), buckets.indices.contains(index) else { return nil }
		return index.isMultiple(of: buckets.count > 5 ? 2 : 1) ? buckets[index].label : nil
	}
}
