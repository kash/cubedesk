import SwiftUI

struct SeriesKey: View {
	let series: StatSeries
	var isDimmed = false

	var body: some View {
		Group {
			if series == .single {
				HStack(spacing: 3) {
					ForEach(0..<3, id: \.self) { _ in Circle().frame(width: 3.5, height: 3.5) }
				}
			} else {
				Capsule().frame(height: series.lineWidth)
			}
		}
		.foregroundStyle(isDimmed ? Palette.tertiaryText : series.color)
		.frame(width: 16, height: 10, alignment: .leading)
		.accessibilityHidden(true)
	}
}
