import SceneKit

@MainActor
final class CubeGlow {
	let node = SCNNode()
	private let material = SCNMaterial()
	private var red = SpringValue(1, response: 0.16)
	private var green = SpringValue(1, response: 0.16)
	private var blue = SpringValue(1, response: 0.16)
	private var intensity = SpringValue(0, response: 0.5)
	private var radius = SpringValue(1, response: 0.5)

	init() {
		let plane = SCNPlane(width: 14, height: 14)
		material.lightingModel = .constant
		material.diffuse.contents = CGColor(gray: 0, alpha: 1)
		material.emission.contents = Self.falloff
		material.transparent.contents = Self.falloff
		material.blendMode = .add
		material.writesToDepthBuffer = false
		material.readsFromDepthBuffer = false
		plane.materials = [material]
		node.geometry = plane
		node.simdPosition = SIMD3(0, 0, -3)
		node.renderingOrder = -10
		apply()
	}

	var isMoving: Bool {
		![red, green, blue, intensity, radius].allSatisfy(\.isSettled)
	}

	func aim(color: SIMD3<Float>, intensity: Float, radius: Float, animated: Bool) {
		red.target = color.x
		green.target = color.y
		blue.target = color.z
		self.intensity.target = intensity
		self.radius.target = radius
		guard !animated else { return }
		red.snap(to: color.x)
		green.snap(to: color.y)
		blue.snap(to: color.z)
		self.intensity.snap(to: intensity)
		self.radius.snap(to: radius)
		apply()
	}

	func advance(by time: Float) {
		red.advance(by: time)
		green.advance(by: time)
		blue.advance(by: time)
		intensity.advance(by: time)
		radius.advance(by: time)
		apply()
	}

	private func apply() {
		node.isHidden = intensity.value < 0.002
		node.simdScale = SIMD3(repeating: max(radius.value, 0.01))
		node.opacity = CGFloat(simd_clamp(intensity.value, 0, 1))
		material.multiply.contents = CGColor(
			srgbRed: CGFloat(simd_clamp(red.value, 0, 1)),
			green: CGFloat(simd_clamp(green.value, 0, 1)),
			blue: CGFloat(simd_clamp(blue.value, 0, 1)),
			alpha: 1
		)
	}

	private static let falloff: CGImage? = {
		let size = 384
		var generator = SystemRandomNumberGenerator()
		var pixels = [UInt8](repeating: 255, count: size * size * 4)
		for row in 0..<size {
			for column in 0..<size {
				let x = (Float(column) + 0.5) / Float(size) * 2 - 1
				let y = (Float(row) + 0.5) / Float(size) * 2 - 1
				let distance = min((x * x + y * y).squareRoot(), 1)
				let light = pow(1 - distance, 2.6)
				let dithered = light * 255 + Float.random(in: 0..<1, using: &generator)
				let level = UInt8(min(max(distance >= 1 ? 0 : dithered, 0), 255))
				let index = (row * size + column) * 4
				pixels[index] = level
				pixels[index + 1] = level
				pixels[index + 2] = level
				pixels[index + 3] = level
			}
		}
		return pixels.withUnsafeMutableBytes { bytes in
			CGContext(
				data: bytes.baseAddress,
				width: size,
				height: size,
				bitsPerComponent: 8,
				bytesPerRow: size * 4,
				space: CGColorSpaceCreateDeviceRGB(),
				bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
			)?.makeImage()
		}
	}()
}
