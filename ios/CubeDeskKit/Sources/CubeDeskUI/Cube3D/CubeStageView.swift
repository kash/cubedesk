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
		#if os(iOS)
		isOpaque = false
		isUserInteractionEnabled = false
		isAccessibilityElement = false
		#endif
	}

	func detach() {
		stage?.setAttached(false)
		stage = nil
		scene = nil
	}

	#if os(macOS)
	override func layout() {
		super.layout()
		stage?.layout(bounds.size)
	}

	override func viewDidMoveToWindow() {
		super.viewDidMoveToWindow()
		stage?.setAttached(window != nil)
	}

	override func hitTest(_ point: NSPoint) -> NSView? {
		nil
	}
	#else
	override func layoutSubviews() {
		super.layoutSubviews()
		stage?.layout(bounds.size)
	}

	override func didMoveToWindow() {
		super.didMoveToWindow()
		stage?.setAttached(window != nil)
	}
	#endif
}

#if os(macOS)
struct CubeStageView: NSViewRepresentable {
	let stage: CubeStage

	func makeNSView(context: Context) -> CubeSceneView {
		let view = CubeSceneView()
		view.configure(for: stage)
		return view
	}

	func updateNSView(_ view: CubeSceneView, context: Context) {}

	static func dismantleNSView(_ view: CubeSceneView, coordinator: ()) {
		view.detach()
	}
}
#else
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
#endif
