import CubeDeskCore
import SwiftUI

struct RunningTime: View {
	private static let sample = 12.3456

	let font: Font
	let decimals: Int
	let isRunning: Bool
	@State private var start = ContinuousClock.now
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	var body: some View {
		TimelineView(.animation(paused: !isRunning || reduceMotion)) { _ in
			Text(TimeFormat.string(time, decimals: decimals)).font(font)
		}
		.onChange(of: isRunning) { start = .now }
		.accessibilityHidden(true)
	}

	private var time: Double {
		guard isRunning, !reduceMotion else { return Self.sample }
		return Self.sample + start.duration(to: .now) / .seconds(1)
	}
}
