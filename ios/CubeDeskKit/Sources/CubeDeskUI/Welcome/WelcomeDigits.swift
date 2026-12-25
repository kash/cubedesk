import CubeDeskCore
import SwiftUI

struct WelcomeDigits: View {
	let director: WelcomeDirector

	var body: some View {
		let place = director.layout.time
		let frame = director.layout.timeFrame
		ZStack {
			TimeStrip(content: content, font: place?.font ?? .robotoMono, color: color, maximumSize: place?.size ?? 76)
				.id(isReset)
				.transition(.opacity)
		}
		.frame(width: frame.width, height: frame.height)
		.position(x: frame.midX, y: frame.midY)
		.opacity(isVisible ? 1 : 0)
		.allowsHitTesting(false)
	}

	private var isVisible: Bool { director.beat != .mark && !director.beat.showsForm }

	private var isReset: Bool {
		switch director.beat {
		case .choosing, .account, .leaving: true
		default: false
		}
	}

	private var content: TimeStrip.Content {
		if isReset { return .text(director.layout.time?.text ?? TimeFormat.string(0)) }
		if let time = director.solveTime { return .text(TimeFormat.string(time)) }
		if director.beat == .solving, let start = director.solveStart {
			return .running(since: start.instant, decimals: 2)
		}
		return .text(TimeFormat.string(0))
	}

	private var color: Color {
		switch director.beat {
		case .holding: Palette.waiting
		case .ready: Palette.ready
		default: Palette.text
		}
	}
}
