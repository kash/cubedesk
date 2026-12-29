import simd

public struct CubeAngle: Hashable, Sendable {
	public var yaw: Float
	public var pitch: Float

	public init(yawDegrees: Float, pitchDegrees: Float) {
		yaw = yawDegrees * .pi / 180
		pitch = pitchDegrees * .pi / 180
	}

	public static let logomark = CubeAngle(yawDegrees: -45, pitchDegrees: 30)
	public static let resting = CubeAngle(yawDegrees: -37, pitchDegrees: 27)

	func project(_ point: SIMD3<Float>) -> SIMD2<Float> {
		let rotated = Self.rotation(yaw: yaw, pitch: pitch).act(point)
		return SIMD2(rotated.x, rotated.y)
	}

	static func rotation(yaw: Float, pitch: Float) -> simd_quatf {
		simd_quatf(angle: pitch, axis: SIMD3(1, 0, 0)) * simd_quatf(angle: yaw, axis: SIMD3(0, 1, 0))
	}
}
