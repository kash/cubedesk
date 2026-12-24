import SceneKit

@MainActor
final class StudioLight {
	private static let brightness: Float = 270

	let node = SCNNode()
	private let light = SCNLight()

	var level: Float = 1 {
		didSet { light.intensity = CGFloat(max(level, 0) * Self.brightness) }
	}

	init() {
		light.type = .spot
		light.color = CGColor(srgbRed: 1, green: 0.985, blue: 0.96, alpha: 1)
		light.intensity = CGFloat(Self.brightness)
		light.spotInnerAngle = 20
		light.spotOuterAngle = 75
		light.attenuationStartDistance = 5.5
		light.attenuationEndDistance = 13.5
		light.attenuationFalloffExponent = 1.5
		light.castsShadow = true
		light.shadowMode = .forward
		light.shadowMapSize = CGSize(width: 1024, height: 1024)
		light.shadowSampleCount = 8
		light.shadowRadius = 5
		light.shadowBias = 6
		light.shadowColor = CGColor(gray: 0, alpha: 0.8)
		light.zNear = 2
		light.zFar = 16
		node.light = light
		node.simdPosition = SIMD3(-1.9, 4.9, 6.4)
		node.simdLook(at: .zero)
	}
}
