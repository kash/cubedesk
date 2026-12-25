import SwiftUI

struct WelcomeScene: View {
	let director: WelcomeDirector
	@State private var touchedBeat: WelcomeBeat?
	@State private var orbit: CGSize?
	@GestureState private var isTouching = false

	var body: some View {
		GeometryReader { proxy in
			ZStack {
				GoldFlood(isShown: director.beat == .solved, center: director.heroCenter)
				CubeStageView(stage: director.stage)
					.scaleEffect(director.showsCube ? 1 : 0.8, anchor: cubeAnchor(in: proxy.size))
					.opacity(director.showsCube ? director.cubeOpacity : 0)
				PuzzleFigure(director: director)
				Confetti(bursts: director.beat == .solved ? 1 : 0)
				MarkDrawing(isDrawn: director.markIsDrawn)
					.frame(width: WelcomeScript.markWidth, height: WelcomeScript.markWidth / Logomark.aspectRatio)
					.opacity(director.markIsReal ? 0 : 1)
			}
			.contentShape(.rect)
			.gesture(touch)
			.onChange(of: isTouching) { if !isTouching { touchesEnded() } }
			.onChange(of: proxy.size, initial: true) { director.layout(canvas: proxy.size) }
		}
		.ignoresSafeArea()
		.accessibilityHidden(true)
	}

	private var grip: TimerEngine.Grip {
		switch director.beat {
		case .holding: .holding
		case .ready: .ready
		default: .released
		}
	}

	private func cubeAnchor(in size: CGSize) -> UnitPoint {
		guard size.width > 0, size.height > 0 else { return .center }
		return UnitPoint(x: director.puzzleFrame.midX / size.width, y: director.puzzleFrame.midY / size.height)
	}

	private var touch: some Gesture {
		DragGesture(minimumDistance: 0, coordinateSpace: .global)
			.updating($isTouching) { _, isTouching, _ in isTouching = true }
			.onChanged { drag in
				if touchedBeat == nil {
					touchedBeat = director.beat
					touchBegan(at: drag.startLocation, moment: .now)
				}
				turnCube(drag.translation)
			}
			.onEnded { drag in
				if orbit != nil {
					director.stage.endOrbit(velocity: drag.velocity)
				} else if touchedBeat == .solved {
					director.askForEvent()
				} else if case .account = touchedBeat {
					Keyboard.dismiss()
				}
				orbit = nil
				touchedBeat = nil
				director.release(at: .now)
			}
	}

	private func touchBegan(at point: CGPoint, moment: TimerMoment) {
		if director.beat == .solving { director.stopSolve(at: moment) } else { director.press(at: point) }
	}

	private func turnCube(_ translation: CGSize) {
		guard let touchedBeat, !touchedBeat.takesHold, touchedBeat != .solving, translation != .zero else { return }
		if orbit == nil { director.stage.beginOrbit() }
		director.stage.orbit(by: translation - (orbit ?? .zero))
		orbit = translation
	}

	private func touchesEnded() {
		if orbit != nil { director.stage.endOrbit(velocity: .zero) }
		orbit = nil
		touchedBeat = nil
		director.cancelHold()
	}
}
