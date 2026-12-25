import CubeDeskCore
import SwiftUI

struct RunningTime: View {
	let font: TimerFont
	let decimals: Int
	@State private var start = ContinuousClock.now
	@Environment(\.accessibilityReduceMotion) private var reduceMotion
	@ScaledMetric(relativeTo: .largeTitle) private var size: CGFloat = 80

	var body: some View {
		TimelineView(.animation(paused: reduceMotion)) { _ in
			Text(TimeFormat.string(time, decimals: decimals))
				.font(font.font(size: min(size, 104), weight: .medium))
				.foregroundStyle(Palette.text)
				.lineLimit(1)
				.minimumScaleFactor(0.4)
		}
		.accessibilityHidden(true)
	}

	private var time: Double {
		reduceMotion ? 12.3456 : 8 + start.duration(to: .now) / .seconds(1)
	}
}
