import SwiftUI

public struct CubeView: View {
	private let stage: CubeStage
	private let isInteractive: Bool
	private let grip: AnyShape
	@State private var lastTranslation: CGSize?
	@GestureState private var isDragging = false

	public init(stage: CubeStage, isInteractive: Bool = true, grip: some Shape = Rectangle()) {
		self.stage = stage
		self.grip = AnyShape(grip)
		self.isInteractive = isInteractive
	}

	public var body: some View {
		CubeStageView(stage: stage)
			.onGeometryChange(for: CGSize.self, of: \.size) { size in
				stage.place(in: CGRect(origin: .zero, size: size), animated: false)
			}
			.contentShape(grip)
			.gesture(orbit, isEnabled: isInteractive)
			.onChange(of: isDragging) { if !isDragging { finishOrbit(velocity: .zero) } }
			.accessibilityElement()
			.accessibilityLabel("\(stage.size) by \(stage.size) cube")
	}

	private var orbit: some Gesture {
		DragGesture(minimumDistance: 4)
			.updating($isDragging) { _, isDragging, _ in isDragging = true }
			.onChanged { drag in
				if lastTranslation == nil { stage.beginOrbit() }
				stage.orbit(by: drag.translation - (lastTranslation ?? .zero))
				lastTranslation = drag.translation
			}
			.onEnded { drag in finishOrbit(velocity: drag.velocity) }
	}

	private func finishOrbit(velocity: CGSize) {
		guard lastTranslation != nil else { return }
		lastTranslation = nil
		stage.endOrbit(velocity: velocity)
	}
}

struct CubeResetButton: View {
	let stage: CubeStage
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	var body: some View {
		if stage.orbitState.canReset {
			Button {
				Haptics.shared.select()
				stage.resetOrbit(animated: !reduceMotion)
			} label: {
				Image(systemName: "arrow.counterclockwise")
					.font(.system(size: 15, weight: .medium))
					.foregroundStyle(Palette.text)
					.frame(width: 34, height: 34)
					.background(Palette.raised, in: .circle)
					.frame(width: 44, height: 44)
					.contentShape(.circle)
			}
			.buttonStyle(PressFadeStyle())
			.accessibilityLabel("Reset cube orientation")
			.transition(.opacity.animation(.easeOut(duration: 0.15)))
		}
	}
}

extension CGSize {
	static func - (a: CGSize, b: CGSize) -> CGSize {
		CGSize(width: a.width - b.width, height: a.height - b.height)
	}
}
