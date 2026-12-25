import CubeDeskCore
import SwiftUI

struct TrendReadout: View {
	let data: TrendData
	let scrubber: Scrubber
	@Binding var hidden: Set<StatSeries>
	@Environment(\.dynamicTypeSize) private var typeSize

	private var moment: TrendData.Moment? {
		let index = scrubber.index ?? data.moments.count - 1
		return data.moments.indices.contains(index) ? data.moments[index] : nil
	}

	var body: some View {
		VStack(alignment: .leading, spacing: Spacing.m) {
			Text(caption)
				.font(.subheadline.monospacedDigit())
				.foregroundStyle(Palette.secondaryText)
				.lineLimit(typeSize.isAccessibilitySize ? 2 : 1)
				.minimumScaleFactor(0.7)
				.fixedSize(horizontal: false, vertical: true)
			if typeSize.isAccessibilitySize {
				LazyVGrid(columns: [GridItem(), GridItem()], alignment: .leading, spacing: Spacing.m) { keys }
			} else {
				HStack(alignment: .top, spacing: Spacing.s) { keys }
			}
		}
	}

	private var keys: some View {
		ForEach(data.series) { series in
			SeriesToggle(
				series: series, time: moment?.values[series], isOn: !hidden.contains(series)
			) {
				Haptics.shared.select()
				withAnimation(Motion.fade) { hidden.formSymmetricDifference([series]) }
			}
		}
	}

	private var caption: String {
		guard scrubber.index != nil, let moment else {
			return data.range == .all ? CountText.solves(data.solveCount) : data.range.title
		}
		let solve = "Solve \(CountText.number(moment.solveNumber))"
		return moment.date.map { "\(solve), \(StatsDate.moment($0))" } ?? solve
	}
}

private struct SeriesToggle: View {
	let series: StatSeries
	let time: Double?
	let isOn: Bool
	let action: () -> Void
	@Environment(\.timerFont) private var timerFont

	var body: some View {
		Button(action: action) {
			VStack(alignment: .leading, spacing: 3) {
				HStack(spacing: 5) {
					SeriesKey(series: series, isDimmed: !isOn)
					Text(series.name)
						.font(.caption)
						.foregroundStyle(isOn ? Palette.secondaryText : Palette.tertiaryText)
						.strikethrough(!isOn)
				}
				Text(TimeFormat.string(time))
					.font(timerFont.font(size: 17, weight: .medium, relativeTo: .body))
					.foregroundStyle(isOn ? Palette.text : Palette.tertiaryText)
			}
			.lineLimit(1)
			.minimumScaleFactor(0.5)
			.frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
			.contentShape(.rect)
		}
		.buttonStyle(.plain)
		.accessibilityLabel(series.spokenName)
		.accessibilityValue(TimeFormat.string(time))
		.accessibilityHint(isOn ? "Hides it in the chart" : "Shows it in the chart")
		.accessibilityAddTraits(isOn ? .isSelected : [])
	}
}
