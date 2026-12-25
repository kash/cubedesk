import CubeDeskCore
import SwiftUI

struct PuzzleFigure: View {
	let director: WelcomeDirector

	var body: some View {
		let frame = director.puzzleFrame
		ZStack {
			if !director.showsCube, director.beat != .leaving {
				PuzzleIconView(id: director.event.scramble, look: .solved)
					.frame(width: frame.width * 0.68, height: frame.width * 0.68)
					.id(director.event.id)
					.transition(.scale(scale: 0.8).combined(with: .opacity))
			}
		}
		.position(x: frame.midX, y: frame.midY)
		.accessibilityHidden(true)
	}
}
