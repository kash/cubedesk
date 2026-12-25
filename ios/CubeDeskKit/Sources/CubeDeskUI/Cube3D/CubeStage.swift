import CubeDeskPuzzles
import SceneKit
import SwiftUI

@MainActor
public final class CubeStage {
	private struct Placement {
		var x = SpringValue(0, response: 0.7, damping: 0.86)
		var y = SpringValue(0, response: 0.7, damping: 0.86)
		var edge = SpringValue(120, response: 0.7, damping: 0.86)
	}

	public static let extentPerEdge: CGFloat = 1.74
	private static let cameraDistance: Float = 17

	let scene = SCNScene()
	let cameraNode = SCNNode()
	public private(set) var size: Int
	public var onTurnLanded: ((LayerTurn) -> Void)? {
		get { queue.onTurnLanded }
		set { queue.onTurnLanded = newValue }
	}

	public var isDrifting = false {
		didSet { if isDrifting { wake() } }
	}

	public var returnsToAngle = true

	private let orbitNode = SCNNode()
	private let glow = CubeGlow()
	private let keyLight = StudioLight()
	private let material = SCNMaterial()
	private let cache: CubeletGeometryCache
	private let queue = CubeTurnQueue()
	private var palette: CubePalette
	private var lattice: CubeLattice
	private var morph: SizeMorph?
	private var plates: LogomarkPlates?
	private var platesAreMoving = false

	private var viewport = CGSize.zero
	private var frame: CGRect?
	private var placement = Placement()
	private var yaw = SpringValue(CubeAngle.resting.yaw, response: 1.1, damping: 0.9)
	private var pitch = SpringValue(CubeAngle.resting.pitch, response: 1.1, damping: 0.9)
	private var perspective = SpringValue(1, response: 1.4)
	private var lighting = SpringValue(1, response: 0.8)
	private var charge = SpringValue(0, response: 0.35)
	private var kick = SpringValue(0, response: 0.32, damping: 0.42)
	private var shake = SpringValue(0, response: 0.22, damping: 0.18)
	private var drift = SpringValue(0, response: 1.6)
	private var driftTime: Float = 0
	private var orbit = simd_quatf(ix: 0, iy: 0, iz: 0, r: 1)
	private var orbitVelocity = SIMD2<Float>.zero
	private var orbitRest: Float = 0
	private var isOrbiting = false
	private var heldTarget: simd_quatf?
	private var held = simd_quatf(ix: 0, iy: 0, iz: 0, r: 1)
	private var isAttached = false
	private var steadyFrames = 0
	private var onSteady: (() -> Void)?
	private lazy var clock = FrameClock { [weak self] in self?.advance(by: Float($0)) }

	public init(size: Int = 3, palette: CubePalette = .standard) {
		self.size = size
		self.palette = palette
		cache = CubeletGeometryCache(material: material)
		lattice = CubeLattice(size: size, cache: cache)

		material.lightingModel = .physicallyBased
		material.metalness.contents = 0.0
		material.roughness.contents = SwatchImage.make([0x606060] + Array(repeating: 0x6B6B6B, count: 6))
		material.clearCoat.contents = 0.0
		for property in [material.diffuse, material.roughness] {
			property.magnificationFilter = .nearest
			property.minificationFilter = .nearest
			property.mipFilter = .none
		}
		material.diffuse.contents = SwatchImage.make(palette.swatches)

		scene.background.contents = nil
		scene.lightingEnvironment.contents = StudioEnvironment.image
		scene.rootNode.addChildNode(glow.node)
		scene.rootNode.addChildNode(orbitNode)
		orbitNode.addChildNode(lattice.container)
		cameraNode.camera = SCNCamera()
		cameraNode.simdPosition = SIMD3(0, 0, Self.cameraDistance)
		scene.rootNode.addChildNode(cameraNode)
		scene.rootNode.addChildNode(keyLight.node)
	}
}

public extension CubeStage {
	func enqueue(_ notation: String) {
		enqueue(LayerTurn.sequence(notation, size: size))
	}

	func enqueue(_ turn: CubeTurn) {
		enqueue([LayerTurn(turn, size: size)])
	}

	func enqueue(_ turns: [LayerTurn]) {
		finishReveal()
		let wasIdle = !queue.isBusy
		queue.add(turns, to: lattice)
		wake()
		if wasIdle { advance(by: 1 / 120) }
	}

	func perform(_ turns: [LayerTurn], durations: [Float], completion: (() -> Void)? = nil) {
		queue.add(turns, durations: durations, completion: completion)
		wake()
	}

	func finishTurns() {
		queue.finish(on: lattice)
		wake()
	}

	func dropPendingTurns() -> Int {
		queue.dropWaiting()
	}

	func setState(facelets: String) {
		let faces = facelets.compactMap(CubeFace.init(letter:))
		guard faces.count == size * size * 6 else { return }
		queue.cancel()
		lattice.apply(facelets: faces)
		wake()
	}

	func resetToSolved() {
		queue.cancel()
		lattice.reset()
		wake()
	}

	func setSize(_ size: Int, animated: Bool = true) {
		guard size != self.size, (2...7).contains(size) else { return }
		finishReveal()
		queue.cancel()
		self.size = size
		morph?.outgoing.container.removeFromParentNode()
		let previous = lattice
		lattice = CubeLattice(size: size, cache: cache)
		orbitNode.addChildNode(lattice.container)
		if animated {
			morph = SizeMorph(from: previous, to: lattice)
			if returnsToAngle { yaw.nudge(1.6) }
		} else {
			morph = nil
			previous.container.removeFromParentNode()
		}
		wake()
	}

	func setPalette(_ palette: CubePalette) {
		self.palette = palette
		material.diffuse.contents = SwatchImage.make(palette.swatches)
		wake()
	}

	func place(in frame: CGRect, animated: Bool = true, response: Float = 0.7, damping: Float = 0.86) {
		self.frame = frame
		let isFirst = viewport == .zero || placement.edge.value == 0
		placement.x.response = response
		placement.y.response = response
		placement.edge.response = response
		placement.x.damping = damping
		placement.y.damping = damping
		placement.edge.damping = damping
		placement.x.target = Float(frame.midX)
		placement.y.target = Float(frame.midY)
		placement.edge.target = Float(min(frame.width, frame.height) / Self.extentPerEdge)
		if isFirst || !animated {
			placement.x.snap(to: placement.x.target)
			placement.y.snap(to: placement.y.target)
			placement.edge.snap(to: placement.edge.target)
		}
		wake()
	}

	func aim(_ angle: CubeAngle, extraTurns: Int = 0, response: Float = 1.1, animated: Bool = true) {
		yaw.response = response
		pitch.response = response
		let fullTurn = Float.pi * 2
		let revolutions = (yaw.target / fullTurn).rounded() + Float(extraTurns)
		yaw.target = angle.yaw + revolutions * fullTurn
		pitch.target = angle.pitch
		if !animated {
			yaw.snap(to: angle.yaw)
			pitch.snap(to: angle.pitch)
		}
		wake()
	}

	func beginOrbit() {
		isOrbiting = true
		orbitVelocity = .zero
	}

	func orbit(by translation: CGSize) {
		rotateOrbit(by: SIMD2(Float(translation.width), Float(translation.height)) * 0.0105)
		wake()
	}

	func endOrbit(velocity: CGSize) {
		isOrbiting = false
		orbitRest = 0
		orbitVelocity = simd_clamp(
			SIMD2(Float(velocity.width), Float(velocity.height)) * 0.0105,
			SIMD2(repeating: -14),
			SIMD2(repeating: 14)
		)
		wake()
	}

	func follow(_ orientation: simd_quatf?) {
		heldTarget = orientation
		wake()
	}

	func bump(_ amount: Float = 1) {
		kick.nudge(amount)
		wake()
	}

	func shakeHead() {
		shake.nudge(5)
		wake()
	}

	func setGlow(_ color: SIMD3<Float>, intensity: Float, radius: Float = 1, animated: Bool = true) {
		glow.aim(color: color, intensity: intensity, radius: radius, animated: animated)
		wake()
	}

	func setCharge(_ amount: Float) {
		charge.target = amount
		wake()
	}
}

extension CubeStage {
	func prepareLogomark() {
		plates?.container.removeFromParentNode()
		let plates = LogomarkPlates(palette: palette, material: material)
		self.plates = plates
		platesAreMoving = false
		orbitNode.addChildNode(plates.container)
		lattice.reset(showingStickers: false)
		lighting.snap(to: 0)
		perspective.snap(to: 0)
		yaw.snap(to: CubeAngle.logomark.yaw)
		pitch.snap(to: CubeAngle.logomark.pitch)
		wake()
	}

	func revealFromLogomark() {
		guard plates != nil else { return }
		platesAreMoving = true
		lighting.target = 1
		wake()
	}

	func openPerspective() {
		perspective.target = 1
		wake()
	}

	func finishReveal() {
		guard let plates else { return }
		plates.container.removeFromParentNode()
		self.plates = nil
		platesAreMoving = false
		lattice.reset()
		lighting.target = 1
		perspective.target = 1
		wake()
	}

	func whenSteady(_ action: @escaping () -> Void) {
		steadyFrames = 0
		onSteady = action
		wake()
	}

	private func countSteadyFrame(lasting time: Float) {
		guard let action = onSteady else { return }
		steadyFrames = time < 0.045 ? steadyFrames + 1 : 0
		guard steadyFrames >= 4 else { return }
		onSteady = nil
		action()
	}

	func layout(_ size: CGSize) {
		guard size != viewport, size.width > 0, size.height > 0 else { return }
		let isFirst = viewport == .zero
		viewport = size
		if isFirst {
			place(in: frame ?? CGRect(origin: .zero, size: size), animated: false)
		}
		applyPose()
		wake()
	}

	func setAttached(_ isAttached: Bool) {
		self.isAttached = isAttached
		if isAttached { wake() } else { clock.stop() }
	}

	func advance(by time: Float) {
		SCNTransaction.begin()
		SCNTransaction.disableActions = true
		SCNTransaction.animationDuration = 0
		defer { SCNTransaction.commit() }

		if platesAreMoving, let plates, plates.advance(by: time) { finishReveal() }
		if morph?.advance(by: time) == true {
			morph?.outgoing.container.removeFromParentNode()
			morph = nil
		}
		queue.advance(by: time, on: lattice)
		advanceSprings(by: time)
		advanceOrbit(by: time)
		advanceHeld(by: time)
		glow.advance(by: time)
		applyPose()
		countSteadyFrame(lasting: time)

		if !needsFrames { clock.stop() }
	}

	private var needsFrames: Bool {
		isDrifting || onSteady != nil || queue.isBusy || morph != nil || platesAreMoving || isOrbiting || glow.isMoving
			|| simd_length(orbitVelocity) > 0.01 || needsOrbitReturn || isTurningInHand
			|| ![
				placement.x, placement.y, placement.edge, yaw, pitch, perspective,
				lighting, charge, kick, shake, drift,
			].allSatisfy(\.isSettled)
			|| charge.target > 0
	}

	private var needsOrbitReturn: Bool {
		returnsToAngle && abs(orbit.real) < 0.99999
	}

	private var isTurningInHand: Bool {
		abs(simd_dot(held.vector, heldDestination.vector)) < 0.999999
	}

	private var heldDestination: simd_quatf {
		heldTarget ?? simd_quatf(ix: 0, iy: 0, iz: 0, r: 1)
	}

	private func advanceHeld(by time: Float) {
		held = simd_normalize(simd_slerp(held, heldDestination, 1 - pow(0.75, time * 60)))
	}

	private func wake() {
		guard isAttached else { return }
		clock.start()
	}

	private func advanceSprings(by time: Float) {
		placement.x.advance(by: time)
		placement.y.advance(by: time)
		placement.edge.advance(by: time)
		yaw.advance(by: time)
		pitch.advance(by: time)
		perspective.advance(by: time)
		lighting.advance(by: time)
		charge.advance(by: time)
		kick.advance(by: time)
		shake.advance(by: time)
		drift.target = isDrifting ? 1 : 0
		drift.advance(by: time)
		if drift.value > 0.001 || charge.value > 0.001 { driftTime += time }
	}

	private func advanceOrbit(by time: Float) {
		guard !isOrbiting else { return }
		if simd_length(orbitVelocity) > 0.01 {
			rotateOrbit(by: orbitVelocity * time)
			orbitVelocity *= exp(-2.4 * time)
			return
		}
		orbitVelocity = .zero
		guard needsOrbitReturn else {
			if returnsToAngle { orbit = simd_quatf(ix: 0, iy: 0, iz: 0, r: 1) }
			return
		}
		orbitRest += time
		guard orbitRest > 0.9 else { return }
		let identity = simd_quatf(ix: 0, iy: 0, iz: 0, r: orbit.real < 0 ? -1 : 1)
		let ramp = min((orbitRest - 0.9) / 0.8, 1)
		orbit = simd_slerp(orbit, identity, 1 - exp(-3.2 * ramp * time))
	}

	private func rotateOrbit(by angles: SIMD2<Float>) {
		let turn = simd_quatf(angle: angles.x, axis: SIMD3(0, 1, 0)) * simd_quatf(angle: angles.y, axis: SIMD3(1, 0, 0))
		orbit = simd_normalize(turn * orbit)
	}

	private func applyPose() {
		guard viewport.width > 0, viewport.height > 0, let camera = cameraNode.camera else { return }

		let sway = drift.value * (sin(driftTime * 0.62) * 0.15 + sin(driftTime * 0.27) * 0.05)
		let nod = drift.value * sin(driftTime * 0.47 + 0.8) * 0.055
		let bob = drift.value * sin(driftTime * 0.9) * 0.018
		let tremble = charge.value * charge.value * 0.0055
		let jitter = SIMD2(sin(driftTime * 71), sin(driftTime * 83 + 1)) * tremble

		orbitNode.simdOrientation = orbit * CubeAngle.rotation(
			yaw: yaw.value + sway + jitter.x + shake.value * 0.32,
			pitch: pitch.value + nod + jitter.y
		) * held
		orbitNode.simdScale = SIMD3(repeating: 1 - charge.value * 0.055 + kick.value * 0.06)
		scene.lightingEnvironment.intensity = CGFloat(max(lighting.value, 0))
		keyLight.level = lighting.value

		let distance = Self.cameraDistance
		let convergence = perspective.value / distance
		let pointsPerUnit = placement.edge.value / 3
		let width = Float(viewport.width) / 2
		let height = Float(viewport.height) / 2
		let shift = SIMD2(
			(placement.x.value - width) / width,
			(height - placement.y.value) / height + bob
		)
		let near = -distance + 8
		let far = -distance - 12
		let farWeight = 1 - convergence * (far + distance)
		let slope = farWeight / (far - near)
		let baseWeight = 1 - convergence * distance
		var projection = SCNMatrix4Identity
		projection.m11 = component(pointsPerUnit / width)
		projection.m22 = component(pointsPerUnit / height)
		projection.m31 = component(-convergence * shift.x)
		projection.m32 = component(-convergence * shift.y)
		projection.m33 = component(slope)
		projection.m34 = component(-convergence)
		projection.m41 = component(baseWeight * shift.x)
		projection.m42 = component(baseWeight * shift.y)
		projection.m43 = component(-slope * near)
		projection.m44 = component(baseWeight)
		camera.projectionTransform = projection
	}

	#if os(macOS)
	private func component(_ value: Float) -> CGFloat { CGFloat(value) }
	#else
	private func component(_ value: Float) -> Float { value }
	#endif
}
