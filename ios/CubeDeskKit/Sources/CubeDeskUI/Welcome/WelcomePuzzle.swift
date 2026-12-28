import CubeDeskCore
import SwiftUI

struct WelcomePuzzle: View {
	let event: EventType
	let large: Bool
	let compact: Bool
	@State private var stage: CubeStage?
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	private var side: CGFloat { large ? (compact ? 192 : 252) : (compact ? 136 : 176) }
	private var size: Int? {
		if large { return 3 }
		return event.id == "333mirror" ? nil : ScramblePuzzle.cubeSizes[event.scramble]
	}

	var body: some View {
		ZStack {
			if let stage, size != nil {
				CubeView(stage: stage, grip: Circle())
					.frame(width: 252, height: 252)
					.scaleEffect(side / 252)
			} else if size == nil {
				EventIcon(event: event, size: side * 0.78, isLit: true)
					.id(event.id)
			}
		}
		.frame(width: side, height: side)
		.background {
			RadialGradient(colors: [Palette.blue.opacity(0.13), .clear], center: .center, startRadius: 0, endRadius: side)
				.frame(width: side * 2, height: side * 2)
				.allowsHitTesting(false)
		}
		.accessibilityHidden(true)
		.onChange(of: size, initial: true) {
			guard let size else { return }
			if let stage {
				stage.setSize(size, animated: !reduceMotion)
			} else {
				let stage = CubeStage(size: size)
				if !reduceMotion { stage.autoplay = CubeAutoplay() }
				self.stage = stage
			}
		}
		.onChange(of: reduceMotion) { stage?.autoplay = reduceMotion ? nil : CubeAutoplay() }
	}
}
