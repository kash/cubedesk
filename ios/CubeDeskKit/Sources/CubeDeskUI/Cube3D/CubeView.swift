import SwiftUI

public struct CubeView: View {
	private let stage: CubeStage
	private let isInteractive: Bool
	private let grip: AnyShape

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
			.modifier(CubeGrip(orbit: stage.orbitState, isEnabled: isInteractive))
			.accessibilityElement()
			.accessibilityLabel("\(stage.size) by \(stage.size) cube")
	}
}

struct CubeGrip: ViewModifier {
	let orbit: CubeOrbit
	var isEnabled = true
	@State private var lastTranslation: CGSize?
	@GestureState private var isDragging = false

	func body(content: Content) -> some View {
		content
			.gesture(drag, isEnabled: isEnabled)
			.onChange(of: isDragging) { if !isDragging { finishOrbit(velocity: .zero) } }
	}

	private var drag: some Gesture {
		DragGesture(minimumDistance: 4)
			.updating($isDragging) { _, isDragging, _ in isDragging = true }
			.onChanged { drag in
				if lastTranslation == nil { orbit.begin() }
				orbit.drag(by: drag.translation - (lastTranslation ?? .zero))
				lastTranslation = drag.translation
			}
			.onEnded { drag in finishOrbit(velocity: drag.velocity) }
	}

	private func finishOrbit(velocity: CGSize) {
		guard lastTranslation != nil else { return }
		lastTranslation = nil
		orbit.end(velocity: velocity)
	}
}

struct CubeResetButton: View {
	let orbit: CubeOrbit
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	var body: some View {
		if orbit.canReset {
			Button {
				Haptics.shared.select()
				orbit.reset(animated: !reduceMotion)
			} label: {
				Image(systemName: "arrow.counterclockwise")
					.font(.system(size: 13, weight: .medium))
					.foregroundStyle(Palette.secondaryText.opacity(0.62))
					.frame(width: 44, height: 44)
					.contentShape(.circle)
			}
			.buttonStyle(PressFadeStyle())
			.offset(x: 14, y: 10)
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
