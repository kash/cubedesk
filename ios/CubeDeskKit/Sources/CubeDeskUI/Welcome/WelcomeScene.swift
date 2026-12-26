import SwiftUI

struct WelcomeScene: View {
	let director: WelcomeDirector
	@State private var touchedBeat: WelcomeBeat?
	@State private var orbit: CGSize?
	@GestureState private var isTouching = false

	var body: some View {
		ZStack {
			Confetti(bursts: director.beat == .solved ? 1 : 0, origins: [confettiOrigin], amount: 0.42)
			WelcomePuzzle(director: director)
			mark
			WelcomeDigits(director: director)
		}
		.contentShape(.rect)
		.gesture(touch)
		.onChange(of: isTouching) { if !isTouching { touchesEnded() } }
		.ignoresSafeArea()
		.accessibilityHidden(true)
	}

	private var confettiOrigin: UnitPoint {
		let (canvas, hero) = (director.layout.canvas, director.layout.hero)
		return UnitPoint(x: hero.midX / max(canvas.width, 1), y: hero.midY / max(canvas.height, 1))
	}

	private var mark: some View {
		MarkDrawing(isDrawn: director.markIsDrawn)
			.frame(width: WelcomeScript.markWidth, height: WelcomeScript.markWidth / Logomark.aspectRatio)
			.position(x: director.layout.mark.midX, y: director.layout.mark.midY)
			.opacity(director.markIsReal ? 0 : 1)
	}

	private var touch: some Gesture {
		DragGesture(minimumDistance: 0, coordinateSpace: .global)
			.updating($isTouching) { _, isTouching, _ in isTouching = true }
			.onChanged { drag in
				if touchedBeat == nil {
					touchedBeat = director.beat
					if director.beat == .solving { director.stopSolve(at: .now) } else { director.press() }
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
