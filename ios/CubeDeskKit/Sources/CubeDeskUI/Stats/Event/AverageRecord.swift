import CubeDeskCore
import SwiftUI

struct AverageRecord: View {
	let count: Int
	let average: EventReport.Average?
	let missingSolves: Int
	let size: CGFloat
	@Environment(\.statsActions) private var actions
	@Environment(\.timerFont) private var timerFont

	var body: some View {
		VStack(alignment: .leading, spacing: 2) {
			Button {
				actions.openAverage(.best, count)
			} label: {
				VStack(alignment: .leading, spacing: 0) {
					HStack(spacing: 6) {
						if let series = StatSeries.averaging(count) { SeriesKey(series: series) }
						Text("ao\(String(count))")
							.font(.subheadline)
							.foregroundStyle(Palette.secondaryText)
					}
					Text(TimeFormat.string(average?.best))
						.font(timerFont.font(size: size, weight: .medium, relativeTo: .title))
						.foregroundStyle(average == nil ? Palette.tertiaryText : Palette.text)
						.contentTransition(.numericText())
				}
				.frame(maxWidth: .infinity, alignment: .leading)
				.contentShape(.rect)
			}
			.buttonStyle(PressableStyle())
			.disabled(average?.best == nil)
			.accessibilityLabel("Best average of \(String(count))")
			.accessibilityValue(average == nil ? remaining : TimeFormat.string(average?.best))

			if let average {
				Button {
					actions.openAverage(.current, count)
				} label: {
					HStack(alignment: .firstTextBaseline, spacing: 5) {
						Text("now")
							.font(.footnote)
							.foregroundStyle(Palette.tertiaryText)
						Text(TimeFormat.string(average.current))
							.font(timerFont.font(size: 14, relativeTo: .footnote))
							.foregroundStyle(Palette.secondaryText)
							.contentTransition(.numericText())
					}
					.frame(maxWidth: .infinity, minHeight: 32, alignment: .topLeading)
					.contentShape(.rect)
				}
				.buttonStyle(PressableStyle())
				.accessibilityLabel("Current average of \(String(count))")
				.accessibilityValue(TimeFormat.string(average.current))
			} else {
				Text(remaining)
					.font(.footnote)
					.foregroundStyle(Palette.tertiaryText)
					.contentTransition(.numericText())
					.accessibilityHidden(true)
			}
		}
		.lineLimit(1)
		.minimumScaleFactor(0.5)
	}

	private var remaining: String { "\(CountText.solves(missingSolves)) to go" }
}
