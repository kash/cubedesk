import SceneKit
import SwiftUI

final class CubeSceneView: SCNView {
	private weak var stage: CubeStage?

	func configure(for stage: CubeStage) {
		self.stage = stage
		scene = stage.scene
		pointOfView = stage.cameraNode
		backgroundColor = .clear
		antialiasingMode = .multisampling4X
		preferredFramesPerSecond = 120
		rendersContinuously = false
		autoenablesDefaultLighting = false
		allowsCameraControl = false
		isOpaque = false
		isUserInteractionEnabled = false
		isAccessibilityElement = false
	}

	func detach() {
		stage?.detach(from: self)
		stage = nil
		scene = nil
	}

	override func layoutSubviews() {
		super.layoutSubviews()
		stage?.layout(bounds.size)
	}

	override func didMoveToWindow() {
		super.didMoveToWindow()
		if window != nil { stage?.attach(to: self) } else { stage?.detach(from: self) }
	}
}

struct CubeStageView: UIViewRepresentable {
	let stage: CubeStage

	func makeUIView(context: Context) -> CubeSceneView {
		let view = CubeSceneView()
		view.configure(for: stage)
		return view
	}

	func updateUIView(_ view: CubeSceneView, context: Context) {}

	static func dismantleUIView(_ view: CubeSceneView, coordinator: ()) {
		view.detach()
	}
}
