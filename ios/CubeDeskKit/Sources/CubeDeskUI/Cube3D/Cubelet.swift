import SceneKit

@MainActor
final class Cubelet {
	let node: SCNNode
	let home: SIMD3<Int>
	var position: SIMD3<Int>
	var orientation = simd_quatf(ix: 0, iy: 0, iz: 0, r: 1)
	var scale: Float = 1

	init(position: SIMD3<Int>, geometry: SCNGeometry) {
		home = position
		self.position = position
		node = SCNNode(geometry: geometry)
	}

	func place(rotatedBy rotation: simd_quatf? = nil) {
		let rest = SIMD3<Float>(position) / 2
		if let rotation {
			node.simdPosition = rotation.act(rest)
			node.simdOrientation = rotation * orientation
		} else {
			node.simdPosition = rest
			node.simdOrientation = orientation
		}
		node.simdScale = SIMD3(repeating: max(scale, 0.0001))
		node.isHidden = scale <= 0.001
	}

	func commit(_ turn: LayerTurn) {
		let rotation = simd_quatf(angle: Float(turn.quarterTurns) * .pi / 2, axis: turn.axis.vector)
		let moved = rotation.act(SIMD3<Float>(position))
		position = SIMD3(Int(moved.x.rounded()), Int(moved.y.rounded()), Int(moved.z.rounded()))
		orientation = Self.snapped(rotation * orientation)
		place()
	}

	private static func snapped(_ quaternion: simd_quatf) -> simd_quatf {
		let steps: [Float] = [0, 0.5, Float(0.5).squareRoot(), 1]
		var vector = quaternion.vector
		for index in 0..<4 {
			let magnitude = abs(vector[index])
			let nearest = steps.min { abs($0 - magnitude) < abs($1 - magnitude) } ?? magnitude
			vector[index] = vector[index] < 0 ? -nearest : nearest
		}
		return simd_quatf(vector: simd_normalize(vector))
	}
}
