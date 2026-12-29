import SwiftUI
import simd

@MainActor
@Observable
final class CubeOrbit {
	var returnsToAngle = true
	var onMove: (() -> Void)?
	private(set) var rotation = simd_quatf(ix: 0, iy: 0, iz: 0, r: 1)
	private var orbitVelocity = SIMD2<Float>.zero
	private var orbitRest: Float = 0
	private(set) var canReset = false
	private var isReturning = false
	private(set) var isOrbiting = false

	var isMoving: Bool {
		isOrbiting || simd_length(orbitVelocity) > 0.01 || needsOrbitReturn
	}

	private var needsOrbitReturn: Bool {
		returnsToAngle && abs(rotation.real) < 0.99999
	}

	func begin() {
		isReturning = false
		isOrbiting = true
		canReset = returnsToAngle
		orbitVelocity = .zero
	}

	func drag(by translation: CGSize) {
		rotateOrbit(by: SIMD2(Float(translation.width), Float(translation.height)) * 0.0105)
		onMove?()
	}

	func end(velocity: CGSize) {
		isOrbiting = false
		orbitRest = 0
		orbitVelocity = simd_clamp(
			SIMD2(Float(velocity.width), Float(velocity.height)) * 0.0105,
			SIMD2(repeating: -14),
			SIMD2(repeating: 14)
		)
		onMove?()
	}

	func reset(animated: Bool) {
		orbitVelocity = .zero
		isReturning = true
		canReset = false
		if !animated { rotation = simd_quatf(ix: 0, iy: 0, iz: 0, r: 1) }
		onMove?()
	}

	func advance(by time: Float) {
		advanceOrbit(by: time)
		if !isOrbiting, (isReturning || canReset), !needsOrbitReturn, simd_length(orbitVelocity) <= 0.01 {
			isReturning = false
			if canReset { canReset = false }
		}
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
			if returnsToAngle { rotation = simd_quatf(ix: 0, iy: 0, iz: 0, r: 1) }
			return
		}
		orbitRest += time
		guard isReturning || orbitRest > 0.9 else { return }
		let identity = simd_quatf(ix: 0, iy: 0, iz: 0, r: rotation.real < 0 ? -1 : 1)
		let ramp = min((orbitRest - 0.9) / 0.8, 1)
		rotation = simd_slerp(rotation, identity, 1 - exp(-(isReturning ? 26 : 3.2 * ramp) * time))
	}

	private func rotateOrbit(by angles: SIMD2<Float>) {
		let turn = simd_quatf(angle: angles.x, axis: SIMD3(0, 1, 0)) * simd_quatf(angle: angles.y, axis: SIMD3(1, 0, 0))
		rotation = simd_normalize(turn * rotation)
	}
}
