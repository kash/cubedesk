import CoreGraphics
import Foundation
import simd

enum StudioEnvironment {
	private struct Softbox {
		let direction: SIMD3<Float>
		let halfWidth: Float
		let halfHeight: Float
		let feather: Float
		let intensity: Float

		func light(from ray: SIMD3<Float>) -> Float {
			let facing = simd_dot(ray, direction)
			guard facing > 0 else { return 0 }
			let reference: SIMD3<Float> = abs(direction.y) > 0.9 ? SIMD3(0, 0, -1) : SIMD3(0, 1, 0)
			let right = simd_normalize(simd_cross(reference, direction))
			let up = simd_cross(direction, right)
			let x = abs(simd_dot(ray, right) / facing)
			let y = abs(simd_dot(ray, up) / facing)
			let horizontal = 1 - simd_smoothstep(halfWidth - feather, halfWidth + feather, x)
			let vertical = 1 - simd_smoothstep(halfHeight - feather, halfHeight + feather, y)
			return intensity * horizontal * vertical
		}
	}

	private static let softboxes: [Softbox] = [
		Softbox(direction: simd_normalize(SIMD3(-0.35, 1, 1.0)), halfWidth: 0.7, halfHeight: 0.32, feather: 0.22, intensity: 2.0),
		Softbox(direction: simd_normalize(SIMD3(-1, 0.35, 0.35)), halfWidth: 0.3, halfHeight: 0.6, feather: 0.28, intensity: 2.3),
		Softbox(direction: simd_normalize(SIMD3(1, 0.25, 0.3)), halfWidth: 0.26, halfHeight: 0.8, feather: 0.26, intensity: 4.0),
		Softbox(direction: simd_normalize(SIMD3(-0.8, 0.8, -1)), halfWidth: 0.4, halfHeight: 0.14, feather: 0.14, intensity: 1.6),
	]

	private static let width = 256
	private static let height = 128
	private static let pixels = renderPixels()

	private static func renderPixels() -> Data {
		var pixels = [Float](repeating: 1, count: width * height * 4)
		for row in 0..<height {
			let polar = (Float(row) + 0.5) / Float(height) * .pi
			for column in 0..<width {
				let azimuth = (Float(column) + 0.5) / Float(width) * 2 * .pi
				let ray = SIMD3(sin(polar) * cos(azimuth), cos(polar), sin(polar) * sin(azimuth))
				let ambient = 0.025 + 0.05 * max(ray.y, 0)
				let light = softboxes.reduce(ambient) { $0 + $1.light(from: ray) }
				let index = (row * width + column) * 4
				pixels[index] = light * 0.99
				pixels[index + 1] = light
				pixels[index + 2] = light * 1.02
			}
		}
		return pixels.withUnsafeBufferPointer { Data(buffer: $0) }
	}

	static func makeImage() -> CGImage? {
		guard
			let space = CGColorSpace(name: CGColorSpace.extendedLinearSRGB),
			let provider = CGDataProvider(data: pixels as CFData)
		else { return nil }
		let info = CGBitmapInfo.floatComponents.rawValue
			| CGBitmapInfo.byteOrder32Little.rawValue
			| CGImageAlphaInfo.noneSkipLast.rawValue
		return CGImage(
			width: width,
			height: height,
			bitsPerComponent: 32,
			bitsPerPixel: 128,
			bytesPerRow: width * 16,
			space: space,
			bitmapInfo: CGBitmapInfo(rawValue: info),
			provider: provider,
			decode: nil,
			shouldInterpolate: true,
			intent: .defaultIntent
		)
	}
}
