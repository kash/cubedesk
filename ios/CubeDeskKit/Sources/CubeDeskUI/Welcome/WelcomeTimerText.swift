import SwiftUI

struct WelcomeTimerText: View {
	let director: WelcomeDirector
	let beat: WelcomeBeat
	@ScaledMetric(relativeTo: .largeTitle) private var size: CGFloat = 84

	var body: some View {
		TimelineView(.animation(paused: beat != .solving)) { _ in
			Text(text)
				.font(TimerFont.robotoMono.font(size: min(size, 120), weight: .medium))
				.kerning(-3)
				.foregroundStyle(tint)
				.lineLimit(1)
				.minimumScaleFactor(0.5)
		}
	}

	private var text: String {
		if let time = director.solveTime { return time.timerText }
		if beat == .solving, let start = director.solveStart {
			return start.duration(to: .now).timerText
		}
		return "0.00"
	}

	private var tint: Color {
		switch beat {
		case .holding: Palette.waiting
		case .ready: Palette.ready
		default: Palette.text
		}
	}
}
