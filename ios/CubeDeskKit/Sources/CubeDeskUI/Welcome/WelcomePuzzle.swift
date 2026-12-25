import CubeDeskCore
import SwiftUI

struct WelcomePuzzle: View {
	let director: WelcomeDirector

	var body: some View {
		let frame = director.puzzleFrame
		ZStack {
			CubeStageView(stage: director.stage)
				.opacity(director.showsCube ? director.cubeOpacity : 0)
			ZStack {
				if !director.showsCube, director.beat != .leaving {
					PuzzleIconView(id: director.event.scramble, look: director.event.scramble == "none" ? .plain : .solved)
						.frame(width: frame.width * 0.6, height: frame.width * 0.6)
						.id(director.event.id)
						.transition(.opacity)
				}
			}
			.position(x: frame.midX, y: frame.midY)
		}
	}
}
